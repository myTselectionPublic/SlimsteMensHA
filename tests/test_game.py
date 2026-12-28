"""Exercise the actual game modules without starting Home Assistant."""

import asyncio
import json
from dataclasses import replace
from pathlib import Path
import tempfile
import unittest
from unittest.mock import AsyncMock, Mock, patch

from aiohttp import FormData, web
from aiohttp.test_utils import TestClient, TestServer
from aiohttp.web import HTTPNotFound, HTTPServiceUnavailable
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
    "homeassistant.components.lovelace.const": ha.components.lovelace.const,
    "homeassistant.components.lovelace.dashboard": ha.components.lovelace.dashboard,
    "homeassistant.components.http": ha.components.http,
    "homeassistant.components.http.auth": ha.components.http.auth,
    "homeassistant.const": ha.const,
    "homeassistant.core": ha.core,
    "homeassistant.helpers": ha.helpers,
    "homeassistant.helpers.state": ha.helpers.state,
    "homeassistant.helpers.storage": ha.helpers.storage,
}):
    from custom_components.slimste_mens import Studio, MediaView, video_ended, video_progress, cast, cast_ready, initial_packs, subscribe
    from custom_components import slimste_mens
    from custom_components.slimste_mens.game import Game
    from custom_components.slimste_mens.dashboards import Dashboards, LOVELACE_DATA
    from custom_components.slimste_mens.creator import CreateView, KEY_HASS_USER
    from custom_components.slimste_mens import demo_install
    from custom_components.slimste_mens import lighting
    from custom_components.slimste_mens.language import TITLES, system_language
    from custom_components.slimste_mens.packs import load_packs
    from custom_components.slimste_mens.video import convert_video


ROOT = Path(__file__).resolve().parents[1]


class GameTest(unittest.TestCase):
    def setUp(self):
        self.packs, errors = load_packs(ROOT / "slimste_mens/games")
        self.assertFalse(errors)
        self.demo = self.packs["quizavond"]
        # Exercise freely configured points and clocks separately from named rounds.
        first, _, picture, video = self.demo.questions[:4]
        puzzle = next(q for q in self.demo.questions if q.category == "Puzzel")
        questions = [
            replace(first, seconds=15),
            replace(first, answers=["België", "Nederland", "Luxemburg"]),
            picture, replace(video, points=15),
            replace(first, clues=["koek", "moes"], answers=["Appel"]), puzzle,
        ]
        self.timed = replace(self.demo, start_seconds=90, questions=[
            replace(q, category="Vrij spel") for q in questions
        ])
        self.packs["quizavond"] = replace(self.timed, start_seconds=0)
        self.game = Game(self.packs["quizavond"], ["Mia", "Sam"])

    def test_standard_demo(self):
        self.game = Game(self.demo, ["A", "B", "C"])
        self.assertEqual(self.game.state.scores, [60, 60, 60])
        layout = [("3-6-9", 15, 1, 0), ("Open deur", 3, 4, 20),
                  ("Puzzel", 3, 3, 30), ("Galerij", 30, 1, 15),
                  ("Collectief geheugen", 3, 5, 10), ("Finale", 10, 5, -20)]
        i = 0
        for category, count, answers, points in layout:
            for position in range(1, count + 1):
                self.act("move", i)
                self.act("screen", "question")
                q = self.game.question
                self.assertEqual((q.category, len(q.answers)), (category, answers))
                bonus = category == "3-6-9" and position % 3 == 0
                self.assertEqual(self.game.reward(), 10 if bonus else points)
                if category in ("Open deur", "Collectief geheugen"):
                    self.assertEqual(q.kind, "video")
                    self.assertIsNone(self.game.state.deadline)
                    self.assertTrue(self.game.video_ended(self.game.state.video_token, 100))
                if category == "Puzzel":
                    self.assertEqual([q.groups.count(n) for n in range(3)], [4, 4, 4])
                if category == "Galerij":
                    self.assertEqual(q.kind, "image")
                    self.assertIsNotNone(self.game.gallery)
                self.assertEqual(self.game.snapshot(True, 100)["running"], category != "3-6-9")
                i += 1
        self.assertEqual(i, len(self.demo.questions))
        for answer in range(3):
            self.act("award", answer)
        self.assertTrue(self.game.snapshot(True, 100)["finished"])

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

    def test_video_wait_and_handoff(self):
        for category in ("Open deur", "Collectief geheugen"):
            q = replace(self.timed.questions[3], category=category, answers=["A", "B"])
            pack = replace(self.timed, questions=[q])
            self.game = Game(pack, ["A", "B", "C"])
            self.act("screen", "question")
            token = self.game.snapshot(False, 100)["video_token"]
            self.assertNotIn("prompt", self.game.snapshot(False, 101))
            self.assertEqual(self.game.snapshot(True, 101)["prompt"], q.prompt)
            self.assertNotIn("video_token", self.game.snapshot(True, 100))
            self.assertEqual(self.game.snapshot(True, 150)["scores"], [90, 90, 90])
            with self.assertRaises(ValueError):
                self.act("clock", now=150)
            self.act("replay", now=151)
            self.assertFalse(self.game.video_ended(token, 152))
            token = self.game.snapshot(False, 153)["video_token"]
            self.game = Game.restore({pack.key:pack}, self.game.save())
            self.assertTrue(self.game.video_ended(token, 160))
            self.assertEqual(self.game.snapshot(False, 160)["prompt"], q.prompt)
            self.assertFalse(self.game.video_ended(token, 161))
            self.act("pass", now=165)
            self.assertEqual(self.game.snapshot(False, 168)["scores"], [85, 87, 90])
            self.act("active", 2, 170)
            self.assertEqual(self.game.snapshot(False, 173)["scores"], [85, 85, 87])

    def test_open_door_replay_after_completion_and_skip(self):
        q = replace(self.timed.questions[3], category="Open deur", answers=["A", "B"])
        self.game = Game(replace(self.timed, questions=[q]), ["A", "B"])
        with self.assertRaises(ValueError):
            self.act("replay")
        self.act("screen", "question")
        token = self.game.state.video_token
        self.assertTrue(self.game.video_ended(token, 105))
        self.act("award", 0, 106)
        deadline = self.game.state.deadline
        self.act("replay", now=107)
        self.assertIsNone(self.game.state.deadline)
        self.assertEqual(self.game.time_left(108), deadline - 107)
        self.assertFalse(self.game.video_ended(token, 108))
        self.act("video_skip", now=109)
        self.assertEqual(self.game.state.deadline, deadline + 2)
        self.act("screen", "scores", 110)
        self.assertTrue(self.game.snapshot(True, 110)["video_seen"])
        scores = self.game.snapshot(False, 110)["scores"]
        self.act("replay", now=111)
        tv = self.game.snapshot(False, 112)
        self.assertEqual(tv["screen"], "question")
        self.assertEqual(tv["answers"], [])
        self.assertTrue(self.game.video_ended(tv["video_token"], 115))
        tv = self.game.snapshot(False, 116)
        self.assertFalse(tv["running"])
        self.assertEqual(tv["scores"], scores)
        self.assertEqual(tv["answers"][0]["text"], "A")

    def test_replay_preserves_clock_state(self):
        q = replace(self.timed.questions[3], category="Open deur")
        for seconds in (90, 0):
            pack = replace(self.timed, start_seconds=seconds, questions=[q])
            for running in (True, False):
                for skip in (True, False):
                    with self.subTest(seconds=seconds, running=running, skip=skip):
                        self.game = Game(pack, ["A", "B"])
                        self.act("screen", "question")
                        self.act("video_skip", now=101)
                        if not seconds:
                            self.act("clock", now=101)
                        if not running:
                            self.act("clock", now=102)
                        remaining = self.game.time_left(103.5)
                        self.act("replay", now=103.5)
                        old = self.game.state.video_token
                        self.act("replay", now=110)
                        self.game = Game.restore({pack.key: pack}, self.game.save())
                        self.assertFalse(self.game.video_ended(old, 115))
                        self.assertIsNone(self.game.state.deadline)
                        self.assertEqual(self.game.time_left(120), remaining)
                        if skip:
                            self.act("video_skip", now=120)
                        else:
                            self.assertTrue(self.game.video_ended(self.game.state.video_token, 120))
                        self.assertEqual(self.game.time_left(121), remaining - int(running))

    def test_switch_during_video_and_stale_end(self):
        q = replace(self.timed.questions[3], category="Open deur")
        for action in ("active", "pass"):
            self.game = Game(replace(self.timed, questions=[q]), ["A", "B"])
            self.act("screen", "question")
            old = self.game.state.video_token
            self.act("screen", "scores", 102)
            self.act("screen", "question", 103)
            self.assertFalse(self.game.video_ended(old, 104))
            token = self.game.state.video_token
            self.act(action, 1, 105)
            self.assertNotIn("prompt", self.game.snapshot(False, 108))
            self.assertTrue(self.game.video_ended(token, 109))
            self.assertEqual(self.game.snapshot(False, 109)["prompt"], q.prompt)
            self.assertEqual(self.game.snapshot(False, 110)["scores"], [90, 85])

    def test_video_replay_hides_prompts_in_all_modes(self):
        for pack in (self.demo, self.timed, self.packs["quizavond"]):
            self.game = Game(pack, ["A", "B"])
            self.act("move", 3)
            self.act("screen", "question")
            for now in (101, 105):
                view = self.game.snapshot(False, now)
                self.assertNotIn("prompt", view)
                self.assertEqual(view["answers"], [])
                remaining = self.game.time_left(now + 1)
                self.assertTrue(self.game.video_ended(view["video_token"], now + 1))
                self.assertEqual(self.game.time_left(now + 1), remaining)
                self.assertEqual(self.game.snapshot(False, now + 1)["prompt"], pack.questions[3].prompt)
                self.act("replay", now=now + 2)

    def test_tv_audio_is_independent_of_playback_and_clock(self):
        self.game = Game(self.demo, ["A", "B"])
        with self.assertRaises(ValueError):
            self.act("video_volume", 45)
        self.act("move", 15)
        self.act("screen", "question")
        self.act("video_pause")
        token = self.game.state.video_token
        for action, value in [("video_volume", -1), ("video_volume", 101),
                              ("video_volume", True), ("video_mute", 2)]:
            with self.assertRaises(ValueError):
                self.act(action, value)
        self.act("video_volume", 35)
        self.act("video_mute", 1)
        self.game = Game.restore({"quizavond":self.demo}, self.game.save())
        tv = self.game.snapshot(False, 110)
        self.assertTrue(tv["video_muted"])
        self.assertTrue(tv["video_paused"])
        self.assertEqual(tv["video_token"], token)
        self.assertFalse(tv["running"])
        self.act("replay", now=111)
        self.assertTrue(self.game.snapshot(True, 112)["video_muted"])
        self.act("video_mute", 0, 113)
        self.assertFalse(self.game.snapshot(False, 114)["video_muted"])
        self.assertEqual(self.game.snapshot(False, 114)["video_volume"], 35)
        self.act("move", 16, 115)
        self.act("screen", "question", 116)
        self.assertEqual(self.game.snapshot(True, 117)["video_volume"], 35)

    def test_video_remote_skips_to_question_and_preserves_turn(self):
        self.game = Game(self.demo, ["A", "B"])
        self.act("move", 15)
        self.act("screen", "question")
        token = self.game.state.video_token
        self.act("video_pause", now=102)
        self.assertTrue(self.game.snapshot(False, 110)["video_paused"])
        self.assertNotIn("prompt", self.game.snapshot(False, 110))
        self.assertIsNone(self.game.state.deadline)
        self.act("video_resume", now=111)
        self.assertEqual(self.game.state.video_token, token)
        self.act("video_pause", now=112)
        self.act("video_skip", now=113)
        view = self.game.snapshot(False, 115)
        self.assertTrue(view["video_skipped"])
        self.assertEqual(view["prompt"], self.game.question.prompt)
        self.assertEqual(view["scores"], [58, 60])
        self.assertFalse(self.game.video_ended(token, 116))
        with self.assertRaises(ValueError):
            self.act("video_resume", now=116)
        self.act("replay", now=117)
        self.assertFalse(self.game.snapshot(False, 118)["video_paused"])
        self.act("video_skip", now=119)
        self.assertEqual(self.game.time_left(120), 55)

    def gallery_game(self, names):
        pictures = [replace(self.timed.questions[2], category="Galerij", round_number=1,
                            prompt=f"Test ({i % 10 + 1}/10)", answers=[f"Answer {i}"])
                    for i in range(20)]
        self.game = Game(replace(self.timed, questions=pictures), names)
        self.act("screen", "question")

    def test_gallery_review_is_read_only_and_scoped_to_set(self):
        self.gallery_game(["A", "B"])
        for start in [0, 10]:
            if start:
                self.act("move", start)
                self.act("screen", "question")
            for i in range(10):
                self.assertEqual(self.game.snapshot(False, 100)["prompt"], "")
                if i == 9:
                    with self.assertRaises(ValueError):
                        self.act("review", 0)
                self.act("pass" if i == 3 else "award", 0)
            if start:
                self.act("pass")
            self.assertEqual(self.game.gallery_done, bool(start))
            self.act("review", 0)
            self.assertTrue(self.game.gallery_done)
            scores = self.game.state.scores.copy()
            reveals = json.dumps(self.game.state.reveals)
            for i in [*range(10), 8, 0]:
                self.act("review", i)
                view = self.game.snapshot(False, 150)
                self.assertEqual(view["prompt"], f"Answer {start+i}")
                self.assertEqual(view["kind"], "image")
                self.assertEqual(view["index"], start+9)
                self.assertIsNone(self.game.state.deadline)
            for action, value in [("award", 0), ("review", -1), ("review", 10), ("clock", None)]:
                with self.assertRaises(ValueError):
                    self.act(action, value)
            self.assertEqual(self.game.state.scores, scores)
            self.assertEqual(json.dumps(self.game.state.reveals), reveals)
            self.act("screen", "scores")
            self.assertNotIn("prompt", self.game.snapshot(False, 150))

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
        self.assertEqual(view["prompt"], "")
        self.assertEqual(self.game.snapshot(True, 113)["prompt"], "")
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

    def test_first_selection_opens_round(self):
        for starter in (0, 2):
            self.standard_game()
            self.assertEqual(self.game.snapshot(False, 100)["screen"], "title")
            self.act("active", starter)
            view = self.game.snapshot(False, 101)
            self.assertEqual((view["screen"], view["active"]), ("round", starter))
            self.assertNotIn("prompt", view)
            self.assertEqual(view["round_size"], 15)
            self.assertEqual(view["bonus_questions"], [3, 6, 9, 12, 15])
            self.assertIsNone(self.game.state.deadline)

    def test_read_opening_aloud(self):
        self.game = Game(self.demo, ["A", "B", "C"])
        self.act("active", 0)
        self.act("reveal", 0)
        self.assertEqual(self.game.state.active, 1)
        self.act("award", 0)
        self.assertEqual(self.game.snapshot(False, 100)["screen"], "round")
        self.assertEqual(self.game.state.scores, [60, 60, 60])
        self.act("move", 1)
        for _ in range(3):
            self.act("reveal", 0)
        self.assertEqual(self.game.snapshot(True, 100)["answers"][0]["owner"], -1)
        self.assertNotIn("answers", self.game.snapshot(False, 100))
        self.act("move", 2)
        self.assertEqual(self.game.state.active, 1)
        self.act("award", 0)
        tv = self.game.snapshot(False, 100)
        self.assertEqual((tv["screen"], tv["scores"]), ("scores", [60, 70, 60]))
        for field in ("prompt", "answers", "kind", "media"):
            self.assertNotIn(field, tv)
        self.act("reveal", 0)
        self.assertEqual(self.game.state.scores, [60, 60, 60])
        self.act("screen", "question")
        self.assertEqual(self.game.snapshot(False, 100)["kind"], "image")
        self.act("award", 0)
        self.assertEqual(self.game.state.scores, [60, 70, 60])

    def test_hidden_marking_only_during_opening(self):
        self.standard_game()
        for screen in ("title", "final", "round", "scores"):
            if screen == "round":
                self.act("move", 15)
            self.act("screen", screen)
            for action in ("award", "reveal"):
                with self.assertRaises(ValueError):
                    self.act(action, 0)

    def test_opening_bonus_and_turns(self):
        self.standard_game()
        for index in range(15):
            self.act("move", index)
            self.assertEqual(self.game.snapshot(False, 100)["round_position"], index + 1)
            self.act("screen", "question")
            with self.assertRaises(ValueError):
                self.act("clock")
            view = self.game.snapshot(True, 500)
            self.assertEqual(view["round_position"], index + 1)
            self.assertEqual(view["bonus_questions"], [3, 6, 9, 12, 15])
            self.assertFalse(view["running"])
            self.assertIsNone(view["next_player"])
            self.assertEqual(view["points"], 10 if index in (2, 5, 8, 11, 14) else 0)
            self.act("award", 0, 500)
        self.assertEqual(self.game.state.scores, [110, 60, 60])
        self.act("reveal", 0, 501)
        self.assertEqual(self.game.state.scores, [100, 60, 60])
        self.act("move", 15, 502)
        self.assertEqual(self.game.state.active, 1)

    def test_opening_bonus_after_two_misses(self):
        self.standard_game()
        self.act("move", 2)
        self.act("active", 2)
        self.act("screen", "question")
        for player in [0, 1]:
            self.assertEqual(self.game.snapshot(True, 100)["next_attempt"], player)
            self.act("reveal", 0)
            tv = self.game.snapshot(False, 110)
            self.assertEqual((tv["index"], tv["active"], tv["screen"]), (2, player, "question"))
            self.assertIsNone(tv["answers"][0]["text"])
            self.assertFalse(tv["running"])
            self.assertEqual(tv["scores"], [60, 60, 60])
        self.act("award", 0)
        tv = self.game.snapshot(False, 110)
        self.assertEqual(tv["scores"], [60, 70, 60])
        self.assertEqual(tv["answers"][0]["text"], "A")
        self.act("move", 3)
        self.assertEqual(self.game.state.active, 1)
        self.assertEqual(self.game.state.passed, [])

    def test_opening_all_miss(self):
        self.standard_game()
        self.act("screen", "question")
        for _ in range(3):
            self.act("reveal", 0)
        tv = self.game.snapshot(False, 110)
        self.assertEqual(tv["answers"][0]["text"], "A")
        self.assertEqual(tv["scores"], [60, 60, 60])
        self.assertIsNone(self.game.snapshot(True, 110)["next_attempt"])
        self.act("reveal", 0)
        self.assertIsNone(self.game.snapshot(False, 110)["answers"][0]["text"])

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

    def test_round_overview_and_final_selection(self):
        self.standard_game()
        self.game.state.scores = [95, 70, 40]
        self.act("move", 15)
        view = self.game.snapshot(False, 100)
        self.assertEqual((view["screen"], view["category"]), ("round", "Open deur"))
        self.assertNotIn("prompt", view)
        self.act("move", 19)
        self.assertEqual(self.game.snapshot(False, 100)["finalists"], [2, 1])
        self.act("finalists", "top")
        self.assertEqual(self.game.state.finalists, [0, 1])
        self.assertEqual(self.game.state.active, 1)
        self.act("finalists", "bottom")
        self.assertEqual(self.game.state.finalists, [2, 1])
        for invalid in [[0, 0], [1, 3], [1], "all"]:
            with self.assertRaises(ValueError):
                self.act("finalists", invalid)
        self.act("finalists", [0, 2])
        self.assertIsNone(self.game.state.deadline)
        self.act("screen", "question")
        with self.assertRaises(ValueError):
            self.act("finalists", "top")
        self.act("award", 0)
        self.assertEqual(self.game.state.scores, [75, 70, 40])
        self.act("move", 20)
        self.assertEqual(self.game.state.screen, "scores")
        self.assertEqual(self.game.state.finalists, [0, 2])

    def test_final_duel(self):
        self.standard_game()
        self.game.state.scores = [100, 35, 30]
        self.act("move", 19)
        self.act("screen", "question")
        with self.assertRaises(ValueError):
            self.act("active", 0)
        self.act("award", 0, 102)
        self.assertEqual(self.game.snapshot(False, 102)["scores"], [100, 15, 28])
        with self.assertRaises(ValueError):
            self.act("screen", "final_review", 102)
        self.act("award", 1, 103)
        self.assertEqual(self.game.snapshot(False, 110)["scores"], [100, 0, 27])
        self.assertEqual(self.game.snapshot(False, 110)["screen"], "final")
        self.assertNotIn("prompt", self.game.snapshot(False, 110))
        self.assertTrue(self.game.snapshot(True, 110)["finished"])
        with self.assertRaises(ValueError):
            self.act("pass", now=110)
        self.act("reveal", 1, 111)
        self.assertEqual(self.game.snapshot(False, 111)["screen"], "question")
        self.act("move", 20, 112)
        self.assertEqual(self.game.state.active, 1)
        self.act("screen", "question", 113)
        self.assertTrue(self.game.snapshot(True, 128)["finished"])
        self.assertEqual(self.game.snapshot(False, 127)["screen"], "question")
        self.assertEqual(self.game.snapshot(False, 128)["screen"], "final")
        self.assertIsNone(self.game.snapshot(True, 128)["next_player"])
        final = self.game.snapshot(False, 128)
        self.act("screen", "final_review", 130)
        for host in (False, True):
            recap = self.game.snapshot(host, 140)
            self.assertEqual(recap["screen"], "final_review")
            self.assertEqual(recap["prompt"], self.game.question.prompt)
            self.assertEqual([a["text"] for a in recap["answers"]], list(self.game.question.answers))
            self.assertFalse(recap["running"])
        with self.assertRaises(ValueError):
            self.act("award", 0, 141)
        self.act("screen", "winner", 145)
        self.assertEqual(self.game.snapshot(False, 150), final)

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

    def test_quiz_translations(self):
        for number in range(1, 8):
            key = f"quiz{number}"
            original = self.packs[key]
            for language in ("en", "fr"):
                translated = self.packs[f".{language}.{key}"]
                self.assertNotEqual(original.title, translated.title)
                self.assertNotEqual(original.fingerprint, translated.fingerprint)
                self.assertEqual(original.start_seconds, translated.start_seconds)
                game = Game(translated, ["A", "B", "C"])
                dutch = Game(original, ["A", "B", "C"])
                self.assertEqual(Game.restore(self.packs, game.save()).pack, translated)
                for i, (src, dst) in enumerate(zip(original.questions, translated.questions, strict=True)):
                    with self.subTest(pack=translated.key, question=i+1):
                        game.state.index = dutch.state.index = i
                        self.assertEqual(game.rule, dutch.rule)
                        self.assertEqual(game.reward(), dutch.reward())
                        self.assertEqual(game.gallery, dutch.gallery)
                        self.assertNotEqual(src.prompt, dst.prompt)
                        self.assertEqual(len(src.answers), len(dst.answers))
                        self.assertEqual(len(src.clues), len(dst.clues))
                        self.assertEqual(src, replace(dst, category=src.category, prompt=src.prompt,
                                                     answers=src.answers, clues=src.clues))

    def test_translation_isolation(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            folder = root / "family"
            folder.mkdir()
            raw = (ROOT / "slimste_mens/games/quiz1/game.json").read_text(encoding="utf-8-sig")
            data = json.loads(raw)
            data["rounds"] = data["rounds"][:1]
            for name in ("game.json", "game.fr.json"):
                (folder / name).write_text(json.dumps(data))
            (folder / "game.en.json").write_text("{")
            packs, errors = load_packs(root)
            self.assertEqual(list(packs), ["family", ".fr.family"])
            groups = slimste_mens.quiz_groups(packs, "nl")
            self.assertEqual(list(groups), ["family"])
            self.assertEqual(list(groups["family"]), ["nl", "fr"])
            self.assertEqual(len(errors), 1)
            self.assertIn("family/game.en.json", errors[0])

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
            self.assertEqual(item["title"], "Smartest Quizmaster" if key == "host" else "Smartest TV Quiz")
            self.assertEqual(view["title"], item["title"])
            self.assertEqual(view["cards"][0]["type"], "custom:slimste-mens-" + key)
            self.assertEqual(item.get("require_admin", False), key == "host")
            self.assertEqual(item["show_in_sidebar"], key == "host")

    def test_languages(self):
        component = ROOT / "custom_components/slimste_mens"
        for language, title in TITLES.items():
            hass = Mock()
            hass.config.language = language + "-BE"
            self.assertEqual(system_language(hass), language)
            catalog = component / f"translations/{language}.json"
            strings = json.loads(catalog.read_text(encoding="utf-8"))
            self.assertEqual(strings["title"], title)
            self.assertEqual(strings["config"]["step"]["user"]["title"], title)
            if language == "en":
                self.assertEqual(strings, json.loads((component / "strings.json").read_text()))
        hass.config.language = "es"
        self.assertEqual(system_language(hass), "en")
        hass.config.language = None
        self.assertEqual(system_language(hass), "en")

    def test_localized_demo(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            original = Game(self.demo, ["A", "B"])
            for language, title, first in [
                ("en", "Quiz night", "The Seine"),
                ("fr", "Soirée quiz", "La Seine"),
                ("nl", "Quizavond", "De Seine"),
            ]:
                packs, errors = initial_packs(root, language=language)
                self.assertFalse(errors)
                self.assertEqual(packs["quizavond"].title, title)
                self.assertEqual(packs["quizavond"].language, language)
                self.assertEqual({p.language for p in packs.values()}, {"nl", "en", "fr"})
                for key, variant in packs.items():
                    self.assertEqual(variant.key, key)
                    portable = (self.demo if variant.language == "nl"
                                else self.packs[f".{variant.language}.quizavond"])
                    self.assertEqual(variant.title, portable.title)
                    for bundled, standalone in zip(variant.questions, portable.questions, strict=True):
                        self.assertEqual(bundled, replace(standalone, media=bundled.media))
                        if bundled.media:
                            self.assertEqual(bundled.media.read_bytes(), standalone.media.read_bytes())
                restored = Game.restore(packs, original.save())
                self.assertEqual(restored.pack.questions[0].answers, [first])
                self.assertEqual(len(restored.pack.questions), len(self.demo.questions))
                for i, question in enumerate(restored.pack.questions):
                    restored.state.index = original.state.index = i
                    self.assertEqual(original.rule, restored.rule)
                    self.assertEqual(original.reward(), restored.reward())
                    self.assertEqual(original.gallery, restored.gallery)
                    self.assertEqual(len(original.question.answers), len(question.answers))
                    self.assertEqual(len(original.question.clues), len(question.clues))
                    if question.media and question.media.name != "02.mp4" and question.kind == "video":
                        self.assertTrue(question.media.is_file())
                        if language != "nl":
                            self.assertEqual(question.media.name, f"{language}-{original.question.media.name}")
                original.state.index = 0
            file = root / "quizavond/game.json"
            data = json.loads(file.read_text(encoding="utf-8"))
            data["rounds"][0]["questions"][0]["prompt"] = "Custom?"
            file.write_text(json.dumps(data))
            packs, errors = initial_packs(root, language="fr")
            self.assertFalse(errors)
            self.assertEqual(packs["quizavond"].questions[0].prompt, "Custom?")
            self.assertEqual(packs[".demo"].title, "Soirée quiz (démo)")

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
            self.assertEqual(sets["quizavond"].fingerprint, self.demo.fingerprint)
            for file in (path / "quizavond").rglob("*"):
                if file.is_file() and file.name != demo_install.MARKER:
                    original = ROOT / "slimste_mens/games" / file.relative_to(path)
                    self.assertEqual(file.read_bytes(), original.read_bytes())
            game = path / "quizavond/game.json"
            data = json.loads(game.read_text(encoding="utf-8"))
            data["title"] = "Customized"
            game.write_text(json.dumps(data), encoding="utf-8")
            for initial in (True, False):
                packs, errors = initial_packs(path, initial)
                self.assertFalse(errors)
                self.assertEqual(packs["quizavond"].title, "Customized")
                self.assertEqual(packs[".demo"].fingerprint, self.demo.fingerprint)

    def test_demo_upgrade_preserves_other_games_and_media_edits(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "games"
            custom = root / "family"
            custom.mkdir(parents=True)
            source = Path(tmp) / "source"
            source.mkdir()
            game = {"title":"Family", "rounds":[{"name":"R", "questions":[
                {"prompt":"Q", "answers":["A"], "media":"pic.png"}]}]}
            (custom / "game.json").write_text(json.dumps(game))
            (custom / "pic.png").write_bytes(b"custom")
            game["title"] = "Old"
            (source / "game.json").write_text(json.dumps(game))
            (source / "pic.png").write_bytes(b"original")
            with patch.object(demo_install, "DEMO", source):
                packs, errors = initial_packs(root)
                self.assertFalse(errors)
                self.assertEqual(set(packs), {"family", "quizavond"})
                game["title"] = "New"
                (source / "game.json").write_text(json.dumps(game))
                (source / "pic.png").write_bytes(b"new")
                target = root / "quizavond"
                with patch.object(demo_install.shutil, "copytree", side_effect=OSError("disk full")):
                    with self.assertLogs(demo_install.__name__, level="WARNING"):
                        packs, _ = initial_packs(root)
                    self.assertEqual(packs["quizavond"].title, "Old")
                    self.assertEqual(packs[".demo"].title, "New (demo)")
                rename = Path.rename

                def fail_switch(path, destination):
                    if path.name == "new":
                        raise OSError("switch failed")
                    return rename(path, destination)

                with patch.object(Path, "rename", fail_switch):
                    with self.assertLogs(demo_install.__name__, level="WARNING"):
                        packs, _ = initial_packs(root)
                    self.assertEqual(packs["quizavond"].title, "Old")
                    self.assertEqual((target / "pic.png").read_bytes(), b"original")
                packs, errors = initial_packs(root)
                self.assertFalse(errors)
                self.assertEqual(packs["quizavond"].title, "New")
                self.assertEqual((target / "pic.png").read_bytes(), b"new")
                self.assertEqual((custom / "pic.png").read_bytes(), b"custom")
                self.assertEqual(packs["family"].title, "Family")
                with patch.object(demo_install.shutil, "copytree") as copy:
                    initial_packs(root)
                    copy.assert_not_called()
                (target / "pic.png").write_bytes(b"edited")
                (source / "pic.png").write_bytes(b"later")
                packs, errors = initial_packs(root)
                self.assertFalse(errors)
                self.assertEqual((target / "pic.png").read_bytes(), b"edited")
                self.assertEqual(packs[".demo"].questions[0].media.read_bytes(), b"later")
                (target / "pic.png").write_bytes(b"new")
                (target / "notes.txt").write_text("keep")
                initial_packs(root)
                self.assertEqual((target / "notes.txt").read_text(), "keep")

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


class LightingTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.hass = Mock()
        self.hass.async_create_task = asyncio.create_task
        self.hass.services.async_call = AsyncMock()
        self.states = {
            "light.blue": Mock(state="off", attributes={"supported_color_modes": ["rgb"]}),
            "light.red": Mock(state="on", attributes={"supported_color_modes": ["xy"], "brightness": 93}),
            "light.white": Mock(state="on", attributes={"supported_color_modes": ["color_temp"]}),
            "light.lost": Mock(state="unavailable", attributes={"supported_color_modes": ["rgbw"]}),
        }
        self.hass.states.get.side_effect = self.states.get
        self.studio = Studio(self.hass)
        self.hass.data = {"slimste_mens": self.studio}
        self.studio.packs, self.studio.errors = {}, []
        self.game = Game(demo_install.parse_pack(demo_install.DEMO.resolve()), ["A", "B"])
        self.studio.game = self.game
        self.lights = self.studio.lights
        self.restore = self.enterContext(patch.object(lighting, "async_reproduce_state", new_callable=AsyncMock))

    async def change(self, action, **args):
        await self.studio.change(action, args, self.studio.revision)
        if self.lights.worker:
            await self.lights.worker

    async def asyncTearDown(self):
        await self.lights.stop()

    async def test_opt_in_and_restore(self):
        await self.change("screen", value="title")
        self.hass.services.async_call.assert_not_called()
        for invalid in ("light.white", "light.lost", "switch.test", "light.unknown"):
            with self.assertRaises(ValueError):
                await self.change("lights", entities=["light.blue", invalid])
            self.assertFalse(self.lights.original)
        await self.change("lights", entities=["light.red", "light.blue", "light.red"])
        self.assertNotIn("lights", self.studio.view(False))
        self.assertEqual(self.studio.view(True)["lights"], ["light.red", "light.blue"])
        call = self.hass.services.async_call.call_args.args
        self.assertEqual(call[:2], ("light", "turn_on"))
        self.assertEqual(call[2]["entity_id"], ["light.red", "light.blue"])
        await self.change("lights", entities=["light.red"])
        self.restore.assert_awaited_once_with(self.hass, [self.states["light.blue"]])
        await self.change("lights", entities=[])
        self.restore.assert_awaited_with(self.hass, [self.states["light.red"]])
        self.assertFalse(self.lights.original)
        self.hass.services.async_call.reset_mock()
        await self.change("screen", value="question")
        self.hass.services.async_call.assert_not_called()

    async def test_feedback_and_deadlines(self):
        await self.change("lights", entities=["light.blue"])
        await self.change("screen", value="question")
        self.assertEqual(self.lights.target[1], lighting.PLAYERS[0])
        await self.change("reveal", value=0)
        self.assertEqual(self.lights.target[1], lighting.RED)
        await self.change("award", value=0)
        self.assertEqual(self.lights.target[1], lighting.GREEN)
        pending = self.lights.timer
        await self.change("award", value=0)
        self.assertTrue(pending.cancelled())
        self.assertEqual(self.lights.target[1], lighting.PLAYERS[1])
        await self.change("move", value=18)
        await self.change("screen", value="question")
        end = self.game.state.deadline
        self.assertEqual(lighting.cue(self.game, end-10)[2], 5)
        self.assertEqual(lighting.cue(self.game, end-5), (lighting.AMBER, 65, 5))
        self.assertEqual(lighting.cue(self.game, end)[0], lighting.RED)
        pending = self.lights.timer
        await self.change("clock")
        self.assertTrue(pending.cancelled())
        self.assertIsNone(self.lights.timer)
        await self.change("screen", value="final")
        self.assertEqual(self.lights.target[1], lighting.GOLD)

    async def test_stop_during_slow_service(self):
        started, release = asyncio.Event(), asyncio.Event()

        async def slow_call(*args, **kwargs):
            started.set()
            await release.wait()

        self.hass.services.async_call.side_effect = slow_call
        await self.studio.change("lights", {"entities":["light.blue"]}, 0)
        await asyncio.wait_for(started.wait(), 1)
        await self.studio.change("screen", {"value":"question"}, 1)
        await self.studio.change("lights", {"entities":[]}, 2)
        release.set()
        await self.lights.worker
        self.restore.assert_awaited_once_with(self.hass, [self.states["light.blue"]])
        self.hass.services.async_call.assert_awaited_once()


class AdapterTest(unittest.IsolatedAsyncioTestCase):
    async def test_only_quizmaster_in_sidebar(self):
        lovelace = Mock(dashboards={})
        lovelace.resources.async_items.return_value = []
        lovelace.resources.async_create_item = AsyncMock()
        hass = Mock(data={LOVELACE_DATA: lovelace})
        hass.config.language = "nl"
        frontend = ha.components.frontend
        with patch.object(frontend, "async_panel_exists", return_value=False), \
                patch.object(frontend, "async_register_built_in_panel") as register:
            await Dashboards(hass).register()
        panels = {c.kwargs["frontend_url_path"]: c.kwargs for c in register.call_args_list}
        self.assertEqual(panels["slimste-mens-host"]["sidebar_title"], "Smartest Quizmaster")
        self.assertIsNone(panels["slimste-mens-tv"]["sidebar_title"])
        self.assertFalse(panels["slimste-mens-tv"]["require_admin"])

    async def test_answer_cues_are_live_and_do_not_require_lights(self):
        hass = Mock()
        studio = Studio(hass)
        hass.data = {"slimste_mens": studio}
        studio.packs, studio.errors = {}, []
        studio.game = Game(demo_install.parse_pack(demo_install.DEMO.resolve()), ["A", "B"])
        tv, host = Mock(subscriptions={}), Mock(subscriptions={})
        host.user.is_admin = True
        subscribe(hass, host, {"id": 1, "host": True})
        subscribe(hass, tv, {"id": 2, "host": False})

        async def change(action, value, expected=None):
            result = await studio.change(action, {"value": value}, studio.revision)
            self.assertIsNone(result)
            self.assertEqual(tv.send_event.call_args.args[1].get("answer_cue"), expected)
            self.assertNotIn("answer_cue", host.send_event.call_args.args[1])
            self.assertNotIn("answer_cue", studio.view(False))

        await change("screen", "round")
        await change("reveal", 0, "wrong")  # pass the same question to B
        await change("reveal", 0, "wrong")  # last attempt
        await change("reveal", 0)  # undo
        await change("award", 0, "correct")  # even on a zero-bonus question
        tv.subscriptions[2]()
        subscribe(hass, tv, {"id": 3, "host": False})
        self.assertNotIn("answer_cue", tv.send_event.call_args.args[1])
        await change("move", 18)
        await change("screen", "question")
        await change("reveal", 0)  # free reveal
        await change("award", 1, "correct")
        await change("reveal", 1)  # undo scored answer
        await change("pass", None)
        tv.subscriptions[3]()
        self.assertEqual(await studio.change("award", {"value": 1}, studio.revision),
                         {"answer_cue": "correct"})

    def test_quiz_overview(self):
        hass = Mock()
        hass.config.language = "nl"
        studio = Studio(hass)
        hass.data = {"slimste_mens": studio}
        studio.packs, studio.errors = load_packs(ROOT / "slimste_mens/games")
        studio.game = Game(studio.packs["quiz1"], ["A", "B"])
        before = studio.game.save()
        client = Mock()
        msg = {"id": 2, "pack": "quiz1", "player_language": "fr"}
        slimste_mens.overview(hass, client, msg)
        rounds = client.send_result.call_args.args[1]
        questions = studio.packs[".fr.quiz1"].questions
        self.assertEqual([r["number"] for r in rounds],
                         list(dict.fromkeys(q.round_number for q in questions)))
        self.assertEqual([item for r in rounds for item in r["questions"]],
                         [{"prompt": q.prompt, "kind": q.kind} for q in questions])
        slimste_mens.overview(hass, client, dict(msg, pack="missing"))
        client.send_error.assert_called_once()
        self.assertEqual(studio.game.save(), before)

    async def test_player_language_override(self):
        hass = Mock()
        hass.config.language = "en"
        studio = Studio(hass)
        hass.data = {"slimste_mens": studio}
        studio.packs, studio.errors = load_packs(ROOT / "slimste_mens/games")
        defaults = studio.view(True)["set_languages"]
        self.assertNotIn("player_language", studio.view(True))
        self.assertEqual(defaults["quiz1"], "nl")
        self.assertNotIn(".fr.quiz1", defaults)
        self.assertEqual(set(studio.view(True)["set_variants"]["quiz1"]), {"nl", "en", "fr"})
        args = {"pack": "quiz1", "names": ["A", "B"]}
        await studio.change("start", dict(args, player_language="fr"), 0)
        self.assertEqual(studio.view(False)["player_language"], "fr")
        self.assertEqual(studio.view(True)["set_languages"], defaults)
        self.assertEqual(studio.view(True)["player_language"], "fr")
        self.assertEqual(studio.game.question, studio.packs[".fr.quiz1"].questions[0])
        self.assertEqual(studio.view(True)["pack"], "quiz1")
        saved = studio.game.save()
        self.assertEqual(saved["pack"], ".fr.quiz1")
        studio.game = Game.restore(studio.packs, saved)
        self.assertEqual(studio.view(False)["player_language"], "fr")
        self.assertEqual(studio.view(True)["player_language"], "fr")
        with self.assertRaises(ValueError):
            await studio.change("start", dict(args, player_language="xx"), 1)
        self.assertEqual(studio.view(False)["player_language"], "fr")
        del saved["session"]["player_language"]
        studio.game = Game.restore(studio.packs, saved)
        self.assertEqual(studio.view(False)["player_language"], "fr")
        await studio.change("start", args, 1)
        self.assertEqual(studio.view(False)["player_language"], "nl")
        del studio.packs[".fr.quiz1"]
        with self.assertRaises(ValueError):
            await studio.change("start", dict(args, player_language="fr"), 2)
        self.assertEqual(studio.game.pack.key, "quiz1")

    async def test_player_language_follows_set(self):
        hass = Mock()
        hass.config.language = "en-US"
        studio = Studio(hass)
        studio.packs, studio.errors = load_packs(ROOT / "slimste_mens/games")
        for prefix, language in [("", "nl"), (".en.", "en"), (".fr.", "fr")]:
            for number in range(1, 8):
                pack = studio.packs[f"{prefix}quiz{number}"]
                studio.game = Game(pack, ["A", "B"])
                self.assertEqual(studio.view(False)["player_language"], language)
                self.assertEqual(studio.view(True)["player_language"], language)
        hass.config.language = "nl-BE"
        studio.game = Game(replace(pack, language=None), ["A", "B"])
        self.assertEqual(studio.view(False)["player_language"], "nl")

    async def test_create_set(self):
        hass = Mock()
        studio = Studio(hass)
        studio.packs, studio.errors = {}, []
        hass.data = {"slimste_mens": studio}
        hass.async_add_executor_job = asyncio.to_thread
        view = CreateView(hass)
        user = Mock(is_admin=False)

        async def handler(request):
            request[KEY_HASS_USER] = user
            return await view.post(request)

        app = web.Application()
        app.router.add_post(view.url, handler)
        question = {"prompt": "Picture?", "answers": ["A"], "media": True}
        game = {"title": "Weekend", "rounds": [
            {"name": "Pictures", "questions": [question]},
            {"name": "Video", "questions": [dict(question, prompt="Clip?")]}]}

        def upload():
            form = FormData()
            form.add_field("game", json.dumps(game))
            for i, name in enumerate(("01.png", "02.mp4"), 1):
                source = ROOT / "slimste_mens/games/quizavond/media" / name
                form.add_field(str(i), source.read_bytes(), filename=name)
            return form

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            hass.config.path.return_value = tmp
            async with TestClient(TestServer(app)) as client:
                self.assertEqual((await client.post(view.url)).status, 403)
                user.is_admin = True
                question["answers"] = []
                self.assertEqual((await client.post(view.url, data=upload())).status, 400)
                self.assertFalse(list(root.iterdir()))
                question["answers"] = ["A"]
                response = await client.post(view.url, data=upload())
                self.assertEqual(response.status, 201)
                key = (await response.json())["key"]
                self.assertIsNone(studio.game)
                packs, errors = load_packs(root)
                self.assertFalse(errors)
                self.assertEqual(packs[key], studio.packs[key])
                self.assertEqual([q.kind for q in packs[key].questions], ["image", "video"])
                await studio.change("start", {"pack": key, "names": ["A"]}, studio.revision)
                self.assertEqual(studio.game.question.media.name, "1.png")
                self.assertTrue(studio.game.question.media.is_file())

    async def test_video_progress_only_reaches_host_without_revision_change(self):
        hass = Mock()
        studio = Studio(hass)
        hass.data = {"slimste_mens": studio}
        studio.packs, studio.errors = load_packs(ROOT / "slimste_mens/games")
        studio.game = Game(studio.packs["quizavond"], ["A", "B"])
        await studio.change("move", {"value":15}, 0)
        await studio.change("screen", {"value":"question"}, 1)
        host, tv = Mock(subscriptions={}), Mock(subscriptions={})
        for client, is_host in [(tv, False), (host, True)]:
            subscribe(hass, client, {"id":1, "host":is_host})
            client.send_event.reset_mock()
        msg = dict(id=2, token=studio.game.state.video_token, remaining=4, duration=6, duration_ms=6000,
                   position_ms=2250, playing=True, muted=False)
        video_progress(hass, tv, dict(msg, token="old"))
        video_progress(hass, tv, dict(msg, remaining=7))
        video_progress(hass, tv, dict(msg, position_ms=6001))
        video_progress(hass, tv, msg)
        video_progress(hass, tv, msg)
        tv.send_event.assert_not_called()
        host.send_event.assert_called_once_with(1, {
            "video_progress":{"remaining":4, "duration":6, "duration_ms":6000,
                              "position_ms":2250, "playing":True, "muted":False},
            "revision":2})
        video_progress(hass, tv, dict(msg, muted=True))
        self.assertTrue(studio.view(True)["playback"]["muted"])
        video_progress(hass, tv, dict(msg, position_ms=2410, playing=False))
        self.assertFalse(studio.view(True)["playback"]["playing"])
        self.assertEqual(studio.view(True)["playback"]["position_ms"], 2410)
        await studio.change("video_pause", {}, 2)
        self.assertEqual(studio.view(True)["playback"]["remaining"], 4)
        self.assertTrue(studio.view(False)["video_paused"])
        await studio.change("replay", {}, 3)
        video_progress(hass, tv, msg)
        self.assertNotIn("playback", studio.view(True))

    async def test_video_seek_while_playing_and_paused(self):
        hass = Mock()
        studio = Studio(hass)
        hass.data = {"slimste_mens": studio}
        studio.packs, studio.errors = load_packs(ROOT / "slimste_mens/games")
        studio.game = Game(studio.packs["quizavond"], ["A", "B"])
        await studio.change("move", {"value":15}, 0)
        await studio.change("screen", {"value":"question"}, 1)
        with self.assertRaises(ValueError):
            await studio.change("video_seek", {"value":1000}, 2)
        old = studio.game.state.video_token
        studio.report_video(old, 5, 6, 1000, True, False, 5750)
        for invalid in [-1, True, 5751, 0.1]:
            with self.assertRaises(ValueError):
                await studio.change("video_seek", {"value":invalid}, 2)
        await studio.change("video_seek", {"value":4500}, 2)
        studio.report_video(old, 4, 6, 2000, True, False, 5750)
        await studio.video_ended(old)
        self.assertEqual(studio.view(False)["video_position_ms"], 4500)
        self.assertTrue(studio.view(True)["playback"]["playing"])
        self.assertEqual(studio.view(True)["playback"]["remaining"], 2)
        self.assertNotIn("prompt", studio.view(False))
        await studio.change("video_pause", {}, 3)
        await studio.change("video_seek", {"value":0}, 4)
        self.assertTrue(studio.view(False)["video_paused"])
        self.assertEqual(studio.view(False)["video_position_ms"], 0)
        self.assertFalse(studio.view(True)["playback"]["playing"])
        self.assertFalse(studio.view(True)["running"])
        await studio.change("video_resume", {}, 5)
        await studio.video_ended(studio.game.state.video_token)
        self.assertTrue(studio.view(True)["running"])

    async def test_video_end_published_once(self):
        hass = Mock()
        studio = Studio(hass)
        hass.data = {"slimste_mens": studio}
        studio.packs, studio.errors = load_packs(ROOT / "slimste_mens/games")
        pack = studio.packs["quizavond"]
        q = replace(pack.questions[3], category="Collectief geheugen")
        studio.game = Game(replace(pack, questions=[q]), ["A", "B"])
        await studio.change("screen", {"value":"question"}, 0)
        listener = Mock()
        studio.listeners.add(listener)
        token = studio.view(False)["video_token"]
        client = Mock()
        await video_ended(hass, client, {"id": 1, "token": token})
        client.send_result.assert_called_once_with(1)
        await studio.video_ended(token)
        listener.assert_called_once()
        self.assertTrue(studio.view(True)["running"])
        self.assertEqual(studio.revision, 2)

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
        await studio.change("pass", {}, 11)
        await studio.change("review", {"value":0}, 12)
        key = studio.media_key
        self.assertIn("media", studio.view(False))
        self.assertEqual((await MediaView(hass).get(None, key)).status, 200)
        await studio.change("screen", {"value":"scores"}, 13)
        with self.assertRaises(HTTPNotFound):
            await MediaView(hass).get(None, key)

    async def test_video_conversion(self):
        hass = Mock()
        hass.config.path.return_value = "cache"
        studio = Studio(hass)
        hass.data = {"slimste_mens": studio}
        studio.game = Mock()
        studio.game.memory = False
        studio.game.media_question.media = Path("clip.FLV")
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

    async def test_cast_confirmation(self):
        hass = Mock()
        studio = Studio(hass)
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
        # A cold receiver can reach the HA logo before it accepts the view.
        hass.states.get.return_value = Mock(state="playing", attributes={"app_id":"A078F6B0"})
        calls = []

        async def cold_launch(*args, **kwargs):
            calls.append(args)
            if len(calls) == 2:
                await launch(*args, **kwargs)

        hass.services.async_call = cold_launch
        with patch.object(slimste_mens, "CAST_VIEW_RETRY_SECONDS", 0.01):
            await cast(hass, host, request)
        self.assertEqual(calls, [calls[0], calls[0]])
        self.assertEqual(host.send_result.call_count, 2)
        for state, app_id in [("off", "A078F6B0"), ("playing", "another-app")]:
            hass.states.get.return_value = Mock(state=state, attributes={"app_id":app_id})
            hass.services.async_call = AsyncMock()
            with patch.object(slimste_mens, "CAST_VIEW_RETRY_SECONDS", 0.01):
                task = asyncio.create_task(cast(hass, host, request))
                await asyncio.sleep(0.06)
                studio.cast_check[1].set()
                await task
            hass.services.async_call.assert_awaited_once()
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
        self.assertEqual(studio.game.state.screen, "title")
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
