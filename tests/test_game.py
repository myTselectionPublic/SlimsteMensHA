"""Exercise the actual game modules without starting Home Assistant."""

import json
from dataclasses import replace
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch

from aiohttp.web import HTTPNotFound
import yaml


# Only the adapter's HA imports are stubbed. Keep the game and actual media files.
ha = Mock()
api = ha.components.websocket_api
api.websocket_command.side_effect = lambda schema: lambda fn: fn
api.require_admin.side_effect = api.async_response.side_effect = lambda fn: fn
ha.core.callback.side_effect = lambda fn: fn
ha.components.http.HomeAssistantView = object
ha.components.http.auth.async_sign_path.side_effect = lambda hass, path, ttl: path
with patch.dict("sys.modules", {
    "homeassistant": ha,
    "homeassistant.components": ha.components,
    "homeassistant.components.http": ha.components.http,
    "homeassistant.components.http.auth": ha.components.http.auth,
    "homeassistant.core": ha.core,
    "homeassistant.helpers": ha.helpers,
    "homeassistant.helpers.storage": ha.helpers.storage,
}):
    from custom_components.slimste_mens import Studio, MediaView, initial_packs, subscribe
    from custom_components.slimste_mens.game import Game
    from custom_components.slimste_mens.packs import load_packs


ROOT = Path(__file__).resolve().parents[1]


class GameTest(unittest.TestCase):
    def setUp(self):
        self.packs, errors = load_packs(ROOT / "slimste_mens/games")
        self.assertFalse(errors)
        self.timed = self.packs["quizavond"]
        self.packs["quizavond"] = replace(self.timed, start_seconds=0)
        self.game = Game(self.packs["quizavond"], ["Mia", "Sam"])

    def test_timed_pass_and_undo(self):
        self.game = Game(self.timed, ["Mia", "Sam", "Evi"])
        self.act("move", 1)
        self.act("screen", "question")
        self.game.apply("adjust", {"player":2, "value":-5}, 100)
        self.act("clock")
        self.act("award", 1, 106)
        self.assertEqual(self.game.snapshot(False, 107)["scores"], [93, 90, 85])
        self.act("pass", now=108)
        self.assertEqual(self.game.state.active, 2)
        self.assertFalse(self.game.snapshot(True, 109)["running"])
        self.act("reveal", 1, 110)
        self.act("clock", now=111)
        self.act("pass", now=115)
        self.assertEqual(self.game.snapshot(True, 118)["scores"], [82, 90, 81])
        self.assertEqual(self.game.state.active, 1)
        self.assertIsNone(self.game.next_player())

    def test_timed_clock_restore_and_expiry(self):
        self.game = Game(self.timed, ["Mia", "Sam"])
        self.act("screen", "question")
        self.act("clock")
        self.game = Game.restore({"quizavond": self.timed}, self.game.save())
        self.assertEqual(self.game.snapshot(False, 103.5)["scores"], [87, 90])
        self.act("award", 0, 105)
        self.assertEqual(self.game.snapshot(True, 150)["scores"], [95, 90])
        self.act("move", 4, 150)
        self.assertNotIn("clues", self.game.snapshot(False, 151))
        self.act("screen", "question", 152)
        self.assertIn("koek", self.game.snapshot(False, 152)["clues"])
        self.act("clock", now=152)
        self.assertEqual(self.game.snapshot(False, 250)["scores"], [0, 90])
        with self.assertRaises(ValueError):
            self.act("award", 0, 250)
        self.act("pass", now=251)
        self.assertEqual(self.game.state.active, 1)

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
        key = studio.media_key
        handler = MediaView(hass)
        response = await handler.get(None, key)
        self.assertEqual(response.status, 200)
        await studio.change("move", {"value":3}, 3)
        with self.assertRaises(HTTPNotFound):
            await handler.get(None, key)
        client.subscriptions[2]()
        self.assertFalse(studio.listeners)
