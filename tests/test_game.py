"""Exercise the actual game modules without starting Home Assistant."""

import asyncio
import json
from dataclasses import replace
from pathlib import Path
import tempfile
import unittest
from unittest.mock import AsyncMock, Mock, patch

from aiohttp.web import HTTPNotFound, HTTPServiceUnavailable
import yaml


# Only the adapter's HA imports are stubbed. Keep the game and actual media files.
ha = Mock()
api = ha.components.websocket_api
api.websocket_command.side_effect = lambda schema: lambda fn: fn
api.require_admin.side_effect = api.async_response.side_effect = lambda fn: fn
ha.core.callback.side_effect = lambda fn: fn
ha.components.http.HomeAssistantView = object
ha.helpers.network.NoURLAvailableError = ValueError
ha.components.http.auth.async_sign_path.side_effect = lambda hass, path, ttl: path
with patch.dict("sys.modules", {
    "homeassistant": ha,
    "homeassistant.components": ha.components,
    "homeassistant.components.http": ha.components.http,
    "homeassistant.components.http.auth": ha.components.http.auth,
    "homeassistant.core": ha.core,
    "homeassistant.helpers": ha.helpers,
    "homeassistant.helpers.network": ha.helpers.network,
    "homeassistant.helpers.storage": ha.helpers.storage,
}):
    from custom_components.slimste_mens import Studio, MediaView, GuestView, guest_link, cast, cast_ready, initial_packs, subscribe
    from custom_components.slimste_mens.game import Game
    from custom_components.slimste_mens.packs import load_packs
    from custom_components.slimste_mens.video import convert_video


ROOT = Path(__file__).resolve().parents[1]


class GameTest(unittest.TestCase):
    def setUp(self):
        self.packs, errors = load_packs(ROOT / "slimste_mens/games")
        self.assertFalse(errors)
        self.timed = self.packs["quizavond"]
        self.packs["quizavond"] = replace(self.timed, start_seconds=0)
        self.game = Game(self.packs["quizavond"], ["Mia", "Sam"])

    def standard_game(self):
        questions = []
        for rnd, (name, count, answers) in enumerate([
            ("3-6-9", 15, 1), ("Open deur", 1, 4), ("Puzzel", 1, 3),
            ("Galerij", 1, 1), ("Collectief geheugen", 1, 5), ("Finale", 2, 5)
        ], 1):
            questions.extend(replace(self.timed.questions[0], category=name, round_number=rnd,
                                     answers=list("ABCDE"[:answers])) for _ in range(count))
        self.game = Game(replace(self.timed, start_seconds=60, questions=questions),
                         ["Mia", "Sam", "Evi"])

    def gallery_game(self, names):
        pictures = [replace(self.timed.questions[2], category="Galerij", round_number=1,
                            prompt=f"Test ({i % 10 + 1}/10)", answers=[f"Answer {i}"])
                    for i in range(20)]
        self.game = Game(replace(self.timed, questions=pictures), names)
        self.act("screen", "question")

    def test_gallery_images_then_recall(self):
        self.gallery_game(["A", "B", "C"])
        self.game.state.scores[2] = 70
        self.act("pass", now=102)
        self.assertEqual(self.game.snapshot(False, 103)["scores"], [87, 90, 70])
        self.assertEqual(self.game.state.deadline, 190)
        with self.assertRaises(ValueError):
            self.act("active", 2, 103)
        for i in range(1, 10):
            view = self.game.snapshot(False, 102+i)
            self.assertEqual((view["index"], view["active"], view["kind"]), (i, 0, "image"))
            self.act("pass" if i == 6 else "award", 0, 102+i)
        view = self.game.snapshot(False, 113)
        self.assertEqual(view["scores"], [199, 90, 68])
        self.assertEqual(view["active"], 2)
        self.assertTrue(view["memory"])
        self.assertIsNone(view["kind"])
        self.assertIsNone(view["answers"][6]["text"])
        self.assertEqual(self.game.snapshot(True, 113)["answers"][6]["text"], "Answer 6")
        self.act("award", 6, 113)
        self.act("pass", now=115)
        self.game = Game.restore({"quizavond": self.game.pack}, json.loads(json.dumps(self.game.save())))
        view = self.game.snapshot(True, 116)
        self.assertIsNone(view["kind"])
        self.assertIsNone(view["next_player"])
        self.assertEqual(view["scores"], [199, 89, 81])
        self.act("award", 0, 117)
        self.assertFalse(self.game.snapshot(True, 120)["running"])
        self.assertEqual(self.game.state.scores, [199, 103, 81])
        self.act("move", 10, 121)
        self.act("screen", "question", 122)
        self.assertEqual(self.game.snapshot(False, 123)["kind"], "image")
        self.act("move", 0, 124)
        self.assertIsNone(self.game.snapshot(True, 125)["kind"])

    def test_gallery_all_correct_or_no_more_players(self):
        for action, names in [("award", ["A", "B"]), ("pass", ["A"])]:
            self.gallery_game(names)
            for i in range(10):
                self.act(action, 0, 101+i)
            view = self.game.snapshot(True, 120)
            self.assertTrue(view["gallery_done"])
            self.assertFalse(view["running"])
            self.assertEqual(view["active"], 0)
            self.assertIsNone(view["kind"])

    def test_opening_bonus_and_turns(self):
        self.standard_game()
        for index in range(15):
            self.act("move", index)
            self.act("screen", "question")
            with self.assertRaises(ValueError):
                self.act("clock")
            view = self.game.snapshot(True, 500)
            self.assertFalse(view["running"])
            self.assertIsNone(view["next_player"])
            self.assertEqual(view["points"], 10 if index in (2, 5, 8, 11, 14) else 0)
            self.act("award", 0, 500)
        self.assertEqual(self.game.state.scores, [110, 60, 60])
        self.act("reveal", 0, 501)
        self.assertEqual(self.game.state.scores, [100, 60, 60])
        self.act("move", 15, 502)
        self.assertEqual(self.game.state.active, 1)

    def test_opening_miss_and_normal_rounds(self):
        self.standard_game()
        self.act("screen", "question")
        self.act("reveal", 0)
        self.act("move", 1)
        self.assertEqual(self.game.state.active, 1)
        self.game.state.scores = [80, 90, 60]
        for index, bonus in [(15, 20), (16, 30), (17, 15)]:
            self.act("move", index)
            player = self.game.state.active
            before = self.game.state.scores[player]
            self.assertEqual(before, min(self.game.state.scores))
            self.act("screen", "question")
            self.act("award", 0, 103)
            self.assertEqual(self.game.snapshot(True, 103)["scores"][player], before - 3 + bonus)
            self.act("screen", "scores", 103)

    def test_memory_progression_pass_restore_undo(self):
        self.standard_game()
        self.act("move", 18)
        self.act("screen", "question")
        self.act("award", 4)
        self.act("pass")
        self.act("reveal", 1)
        self.assertEqual(self.game.reward(), 20)
        self.act("reveal", 1)
        for i in range(4):
            self.act("award", i)
        self.assertEqual(self.game.state.scores, [70, 200, 60])
        self.game = Game.restore({"quizavond": self.game.pack}, json.loads(json.dumps(self.game.save())))
        self.act("reveal", 1)
        self.assertEqual(self.game.state.scores, [70, 170, 60])
        self.assertEqual(self.game.reward(), 30)

    def test_final_duel(self):
        self.standard_game()
        self.game.state.scores = [100, 35, 30]
        self.act("move", 19)
        self.act("screen", "question")
        with self.assertRaises(ValueError):
            self.act("active", 0)
        self.act("award", 0, 102)
        self.assertEqual(self.game.snapshot(False, 102)["scores"], [100, 15, 28])
        self.act("award", 1, 103)
        self.assertEqual(self.game.snapshot(False, 110)["scores"], [100, 0, 27])
        self.assertTrue(self.game.snapshot(True, 110)["finished"])
        with self.assertRaises(ValueError):
            self.act("pass", now=110)
        self.act("reveal", 1, 111)
        self.act("move", 20, 112)
        self.assertEqual(self.game.state.active, 1)
        self.act("screen", "question", 113)
        self.assertTrue(self.game.snapshot(True, 128)["finished"])
        self.assertIsNone(self.game.snapshot(True, 128)["next_player"])

    def test_timed_pass_and_undo(self):
        self.game = Game(self.timed, ["Mia", "Sam", "Evi"])
        self.act("move", 1)
        self.act("screen", "question")
        self.game.apply("adjust", {"player":2, "value":-5}, 100)
        self.act("award", 1, 106)
        self.assertEqual(self.game.snapshot(False, 107)["scores"], [93, 90, 85])
        self.act("pass", now=108)
        self.assertEqual(self.game.state.active, 2)
        self.assertEqual(self.game.snapshot(True, 109)["scores"], [92, 90, 84])
        self.act("reveal", 1, 110)
        self.act("pass", now=115)
        self.assertEqual(self.game.snapshot(True, 118)["scores"], [82, 87, 78])
        self.assertEqual(self.game.state.active, 1)
        self.assertIsNone(self.game.next_player())

    def test_timed_manual_switch_and_pause(self):
        self.game = Game(self.timed, ["Mia", "Sam"])
        self.act("active", 1)
        self.act("screen", "question", 110)
        self.act("active", 0, 113)
        self.assertEqual(self.game.snapshot(False, 115)["scores"], [88, 87])
        self.act("clock", now=115)
        self.assertEqual(self.game.snapshot(True, 120)["scores"], [88, 87])
        self.act("active", 1, 120)
        self.act("screen", "scores", 122)
        self.act("screen", "question", 130)
        self.assertEqual(self.game.snapshot(False, 131)["scores"], [88, 84])
        self.act("award", 0, 131)
        self.act("active", 0, 132)
        self.assertFalse(self.game.snapshot(True, 133)["running"])

    def test_timed_clock_restore_and_expiry(self):
        self.game = Game(self.timed, ["Mia", "Sam"])
        self.act("screen", "question")
        self.game = Game.restore({"quizavond": self.timed}, self.game.save())
        self.assertEqual(self.game.snapshot(False, 103.5)["scores"], [87, 90])
        self.act("award", 0, 105)
        self.assertEqual(self.game.snapshot(True, 150)["scores"], [95, 90])
        self.act("move", 4, 150)
        self.assertNotIn("clues", self.game.snapshot(False, 151))
        self.act("screen", "question", 152)
        self.assertIn("koek", self.game.snapshot(False, 152)["clues"])
        self.assertEqual(self.game.snapshot(False, 250)["scores"], [0, 90])
        with self.assertRaises(ValueError):
            self.act("award", 0, 250)
        self.act("pass", now=251)
        self.assertEqual(self.game.state.active, 1)
        self.assertEqual(self.game.snapshot(False, 252)["scores"], [0, 89])

    def act(self, action, value=None, now=100):
        self.game.apply(action, {"value": value}, now)

    def test_preview_and_reveal(self):
        self.act("move", 1)
        self.assertNotIn("prompt", self.game.snapshot(False, 100))
        self.assertIn("Nederland", str(self.game.snapshot(True, 100)))
        with self.assertRaises(ValueError):
            self.act("award", 1)
        self.act("screen", "question")
        self.assertNotIn("Nederland", str(self.game.snapshot(False, 100)))
        self.act("award", 1)
        self.act("active", 1)
        self.act("reveal", 0)
        data = self.game.snapshot(False, 100)
        self.assertEqual(data["scores"], [10, 0])
        self.assertIn("Nederland", str(data))
        self.assertNotIn("Luxemburg", str(data))
        self.act("move", 2)
        self.act("move", 1)
        self.act("screen", "question")
        self.act("reveal", 1)
        self.assertEqual(self.game.state.scores, [0, 0])

    def test_clock_and_restore(self):
        self.act("screen", "question")
        self.act("clock")
        self.assertEqual(self.game.snapshot(False, 105)["remaining"], 10)
        self.act("screen", "scores", 107)
        restored = Game.restore(self.packs, json.loads(json.dumps(self.game.save())))
        self.assertEqual(restored.snapshot(True, 201)["remaining"], 8)
        restored.apply("screen", {"value":"question"}, 202)
        restored.apply("clock", {}, 202)
        self.assertEqual(restored.snapshot(False, 222)["remaining"], 0)
        restored.apply("reset_clock", {}, 223)
        self.assertEqual(restored.snapshot(False, 223)["remaining"], 15)

    def test_bad_inputs(self):
        for action, value in [("move", -1), ("active", True), ("move", 8), ("screen", "bad")]:
            with self.assertRaises(ValueError):
                self.act(action, value)
        for names in [[], ["a", " A "], ["a"*19], [" "], list("abcdefg")]:
            with self.assertRaises(ValueError):
                Game(self.game.pack, names)

    def test_media_and_final(self):
        self.act("move", 2)
        self.assertEqual(self.game.question.kind, "image")
        self.act("move", 3)
        self.assertEqual(self.game.question.kind, "video")
        self.act("screen", "question")
        self.act("replay")
        self.act("award", 0)
        self.game.apply("adjust", {"player":1, "value":-4}, 104)
        self.act("screen", "final")
        view = self.game.snapshot(False, 105)
        self.assertEqual(view["scores"], [15, -4])
        self.assertNotIn("answers", view)

    def test_media_formats(self):
        images = "JPEG jpg png WebP gif bmp avif apng".split()
        videos = "mp4 webm m4v FLV Avi mov mkv wmv mpg mpeg 3gp ts m2ts".split()
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp) / "formats"
            folder.mkdir()
            questions = []
            for ext in images + videos:
                path = folder / f"clip.{ext}"
                path.touch()
                questions.append({"prompt": "Q", "answers": ["A"], "media": path.name})
            (folder / "game.json").write_text(json.dumps({
                "title": "Test", "rounds": [{"name": "R", "questions": questions}]
            }))
            packs, errors = load_packs(folder.parent)
            self.assertFalse(errors)
            self.assertEqual([q.kind for q in packs["formats"].questions],
                             ["image"] * len(images) + ["video"] * len(videos))

    def test_conversion_cache(self):
        def encode(args, **kwargs):
            Path(args[-1]).write_bytes(b"mp4")

        with tempfile.TemporaryDirectory() as tmp, patch(
            "subprocess.run", side_effect=encode
        ) as run:
            source = Path(tmp) / "clip.avi"
            cache = Path(tmp) / "cache"
            source.touch()
            result = convert_video(source, cache)
            self.assertEqual(result.read_bytes(), b"mp4")
            self.assertEqual(convert_video(source, cache), result)
            run.assert_called_once()
            source.write_bytes(b"updated")
            self.assertNotEqual(convert_video(source, cache), result)
            self.assertEqual(run.call_count, 2)

    def test_pack_isolation(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "outside.png").touch()
            for index, name in enumerate(["../outside.png", "missing.jpg", "https://x", "game.json", "ok.jpg"]):
                folder = root / str(index)
                folder.mkdir()
                (folder / "ok.jpg").touch()
                q = {"prompt":"Q", "answers":["A"], "media":name}
                (folder / "game.json").write_text(json.dumps({
                    "title":"Test", "rounds":[{"name":"R", "questions":[q]}]
                }))
            packs, errors = load_packs(root)
            self.assertEqual(list(packs), ["4"])
            self.assertEqual(len(errors), 4)

    def test_dashboard_paths(self):
        config = yaml.safe_load((ROOT / "configuration.example.yaml").read_text())
        for key, path in [("host","regie"), ("tv","spel")]:
            item = config["lovelace"]["dashboards"]["slimste-mens-" + key]
            view = yaml.safe_load((ROOT / item["filename"]).read_text())["views"][0]
            self.assertEqual(view["path"], path)
            self.assertEqual(view["cards"][0]["type"], "custom:slimste-mens-" + key)
            self.assertEqual(item.get("require_admin", False), key == "host")

    def test_ui_install_bundle(self):
        component = ROOT / "custom_components/slimste_mens"
        manifest = json.loads((component / "manifest.json").read_text())
        self.assertTrue(manifest["config_flow"])
        self.assertTrue(manifest["single_config_entry"])
        self.assertEqual(json.loads((ROOT / "hacs.json").read_text())["name"], manifest["name"])
        for language in ("nl", "en"):
            strings = json.loads((component / f"translations/{language}.json").read_text())
            self.assertTrue(strings["config"]["step"]["user"]["description"])
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "games"
            sets, errors = initial_packs(path)
            self.assertFalse(errors)
            self.assertEqual(sets["quizavond"].fingerprint, self.timed.fingerprint)
            for file in (path / "quizavond").rglob("*"):
                if file.is_file():
                    original = ROOT / "slimste_mens/games" / file.relative_to(path)
                    self.assertEqual(file.read_bytes(), original.read_bytes())
            game = path / "quizavond/game.json"
            data = json.loads(game.read_text(encoding="utf-8"))
            data["title"] = "Customized"
            game.write_text(json.dumps(data), encoding="utf-8")
            self.assertEqual(initial_packs(path)[0]["quizavond"].title, "Customized")

    def test_clue_group_privacy(self):
        self.act("move", 5)
        self.act("screen", "question")
        self.assertEqual(self.game.snapshot(False, 100)["groups"], [None]*12)
        self.act("award", 1)
        groups = self.game.snapshot(False, 101)["groups"]
        self.assertEqual(groups.count(1), 4)
        self.assertEqual(groups.count(None), 8)
        self.act("screen", "title")
        self.assertNotIn("answers", self.game.snapshot(False, 102))


class AdapterTest(unittest.IsolatedAsyncioTestCase):
    async def test_gallery_revokes_last_image(self):
        hass = Mock()
        studio = Studio(hass)
        hass.data = {"slimste_mens": studio}
        studio.packs, studio.errors = load_packs(ROOT / "slimste_mens/games")
        pack = studio.packs["quizavond"]
        studio.game = Game(replace(pack, questions=[replace(pack.questions[2], category="Galerij")
                                                    for _ in range(10)]), ["A", "B"])
        await studio.change("screen", {"value":"question"}, 0)
        for revision in range(1, 10):
            await studio.change("pass", {}, revision)
        key = studio.media_key
        self.assertIn("media", studio.view(False))
        await studio.change("pass", {}, 10)
        for host in (True, False):
            self.assertNotIn("media", studio.view(host))
        with self.assertRaises(HTTPNotFound):
            await MediaView(hass).get(None, key)

    async def test_video_conversion(self):
        hass = Mock()
        hass.config.path.return_value = "cache"
        studio = Studio(hass)
        hass.data = {"slimste_mens": studio}
        studio.game = Mock()
        studio.game.memory = False
        studio.game.question.media = Path("clip.FLV")
        handler = MediaView(hass)
        key = studio.media_key
        hass.async_add_executor_job = AsyncMock(return_value=Path("converted.mp4"))
        response = await handler.get(None, key)
        self.assertEqual(response._path, Path("clip.FLV"))
        self.assertEqual(response.content_type, "video/x-flv")
        hass.async_add_executor_job.assert_not_awaited()
        studio.game.snapshot.return_value = {"kind": "video"}
        view = studio.view(False)
        self.assertEqual(view["media_fallback"], view["media"] + ".mp4")
        key = view["media_fallback"].split("/")[-1]
        response = await handler.get(None, key)
        self.assertEqual(response.content_type, "video/mp4")
        self.assertEqual(response._path, Path("converted.mp4"))
        hass.async_add_executor_job.assert_awaited_once_with(
            convert_video, Path("clip.FLV"), Path("cache")
        )
        hass.async_add_executor_job.side_effect = FileNotFoundError("ffmpeg")
        with self.assertLogs("custom_components.slimste_mens"), self.assertRaises(HTTPServiceUnavailable):
            await handler.get(None, key)

        def change_question(*args):
            studio.media_key = "next"
            return Path("converted.mp4")

        hass.async_add_executor_job.side_effect = change_question
        with self.assertRaises(HTTPNotFound):
            await handler.get(None, key)

    async def test_guest_access(self):
        hass, host = Mock(), Mock()
        studio = Studio(hass)
        hass.data = {"slimste_mens": studio}
        studio.packs, studio.errors = load_packs(ROOT / "slimste_mens/games")
        await studio.change("start", {"pack":"quizavond", "names":["A"]}, 0)
        await studio.change("screen", {"value":"question"}, 1)
        view = GuestView(hass)
        with self.assertRaises(HTTPNotFound):
            await view.get(None, "unknown")
        guest_link(hass, host, {"id":1, "enable":True})
        key = studio.guest_key
        self.assertEqual(host.send_result.call_args.args[1], "/api/slimste_mens/guest/" + key)
        data = json.loads((await view.get(None, key)).body)
        self.assertTrue(all(a["text"] is None for a in data["answers"]))
        self.assertNotIn("sets", data)
        self.assertNotIn("cast_url", data)
        guest_link(hass, host, {"id":2, "enable":False})
        with self.assertRaises(HTTPNotFound):
            await view.get(None, key)

    async def test_cast_confirmation(self):
        hass = Mock()
        studio = Studio(hass)
        studio.packs, studio.errors = {}, []
        with patch.dict(Studio.view.__globals__, get_url=Mock(return_value="https://quiz.test:8443/")) as scope:
            resolve = scope["get_url"]
            self.assertEqual(studio.view(True)["cast_url"], "https://quiz.test:8443/slimste-mens-tv/spel")
            self.assertNotIn("cast_url", studio.view(False))
            resolve.assert_called_once_with(hass, require_ssl=True, prefer_external=True)
            resolve.side_effect = ValueError
            self.assertIsNone(studio.view(True)["cast_url"])
        hass.data = {"slimste_mens": studio}
        host, tv = Mock(), Mock(subscriptions={})
        request = {"id": 1, "entity_id": "media_player.tv"}

        async def launch(domain, service, data, **kwargs):
            self.assertEqual((domain, service), ("cast", "show_lovelace_view"))
            self.assertEqual(data, {"entity_id": "media_player.tv",
                                    "dashboard_path": "slimste-mens-tv", "view_path": "spel"})
            subscribe(hass, tv, {"id": 2, "host": False})
            token = tv.send_event.call_args.args[1]["cast_check"]
            cast_ready(hass, tv, {"id": 3, "token": "old"})
            self.assertFalse(studio.cast_check[1].is_set())
            cast_ready(hass, tv, {"id": 4, "token": token})

        hass.services.async_call = launch
        await cast(hass, host, request)
        host.send_result.assert_called_once_with(1)
        self.assertIsNone(studio.cast_check)
        hass.services.async_call = AsyncMock()
        with patch("asyncio.timeout", return_value=asyncio.timeout(0)):
            await cast(hass, host, request)
        self.assertEqual(host.send_error.call_args.args[1], "cast_timeout")
        self.assertIsNone(studio.cast_check)

    async def test_roles_broadcast_and_media(self):
        hass = Mock()
        studio = Studio(hass)
        hass.data = {"slimste_mens": studio}
        studio.packs, studio.errors = load_packs(ROOT / "slimste_mens/games")
        await studio.change("start", {"pack":"quizavond", "names":["A"]}, 0)
        client = Mock(subscriptions={})
        client.user.is_admin = False
        subscribe(hass, client, {"id":1, "host":True})
        client.send_error.assert_called_once()
        self.assertFalse(studio.listeners)
        subscribe(hass, client, {"id":2, "host":False})
        await studio.change("move", {"value":2}, 1)
        self.assertNotIn("media", client.send_event.call_args.args[1])
        with self.assertRaises(ValueError):
            await studio.change("move", {"value":4}, 1)
        await studio.change("screen", {"value":"question"}, 2)
        view = client.send_event.call_args.args[1]
        self.assertNotIn("Een vos", str(view))
        self.assertTrue(view["media"].endswith(studio.media_key))
        self.assertNotIn("01.png", view["media"])
        self.assertNotIn("media_fallback", view)
        key = studio.media_key
        handler = MediaView(hass)
        with self.assertRaises(HTTPNotFound):
            await handler.get(None, key + ".mp4")
        response = await handler.get(None, key)
        self.assertEqual(response.status, 200)
        await studio.change("move", {"value":3}, 3)
        with self.assertRaises(HTTPNotFound):
            await handler.get(None, key)
        client.subscriptions[2]()
        self.assertFalse(studio.listeners)
