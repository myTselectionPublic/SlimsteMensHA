"""One quiz shared by all connected dashboards."""

from dataclasses import asdict, dataclass, field
from math import ceil
import re
import secrets

from .packs import Pack, items, label, number

BONUS_QUESTIONS = (3, 6, 9, 12, 15)
ROUND_NAMES = {
    "open door": "open deur", "porte ouverte": "open deur",
    "puzzle": "puzzel", "gallery": "galerij", "galerie": "galerij",
    "gallerij": "galerij", "collective memory": "collectief geheugen",
    "mémoire collective": "collectief geheugen", "final": "finale",
}


@dataclass
class Session:
    names: list[str]
    scores: list[float]
    active: int = 0
    index: int = 0
    screen: str = "title"
    remaining: float = 0
    deadline: float | None = None
    replay: int = 0
    video_token: str | None = None
    video_seen: bool = False
    video_handoff: bool = False
    resume_after_replay: bool = False
    video_paused: bool = False
    video_volume: int = 100
    video_muted: bool = False
    video_mute_id: int = 0
    video_skipped: bool = False
    passed: list[int] = field(default_factory=list)
    # Each entry maps an answer to a player index, or -1 for a plain reveal.
    reveals: dict[str, dict[str, int]] = field(default_factory=dict)
    # Actual score changes, including capped deductions in the final.
    awards: dict[str, dict[str, list]] = field(default_factory=dict)
    finalists: list[int] = field(default_factory=list)
    final_mode: str = "bottom"
    final_started: bool = False
    final_review: bool = False
    review_index: int = 0
    player_language: str | None = None
    # First image index -> players in turn order. -1 closes the gallery.
    galleries: dict[str, list[int]] = field(default_factory=dict)


class Game:
    def __init__(self, pack: Pack, names):
        names = [label(name, 18) for name in items(names, 6)]
        if len(set(name.casefold() for name in names)) != len(names):
            raise ValueError("Kies verschillende namen")
        self.pack = pack
        self.state = Session(names, [pack.start_seconds] * len(names),
                             remaining=pack.questions[0].seconds)
        self._select_starter()

    @property
    def question(self):
        return self.pack.questions[self.state.index]

    @property
    def rule(self):
        if not self.pack.start_seconds:
            return ""
        name = self.question.category.casefold()
        if re.fullmatch(r"3[ -]*6[ -]*9", name):
            return "369"
        name = name.removeprefix("het ")
        return ROUND_NAMES.get(name, name)

    @property
    def round_position(self):
        return sum(q.round_number == self.question.round_number
                   for q in self.pack.questions[:self.state.index + 1])

    @property
    def gallery(self):
        if self.rule != "galerij":
            return None
        start = self.state.index - (self.round_position - 1) % 10
        block = self.pack.questions[start:start + 10]
        if len(block) == 10 and all(q.round_number == self.question.round_number
                                    and len(q.answers) == 1 for q in block):
            return range(start, start + 10)
        return None

    @property
    def gallery_turns(self):
        return self.state.galleries.get(str(self.gallery.start), []) if self.gallery else []

    @property
    def memory(self):
        return len(self.gallery_turns) > 1

    @property
    def gallery_done(self):
        return self.memory and (-1 in self.gallery_turns or not self._open_answers())

    @property
    def media_question(self):
        if self.state.screen == "review":
            return self.pack.questions[self.gallery[self.state.review_index]]
        return self.question

    def _answer_slots(self):
        if self.memory:
            return [(str(index), "0") for index in self.gallery]
        return [(str(self.state.index), str(i)) for i in range(len(self.question.answers))]

    def _open_answers(self):
        return any(key not in self.state.reveals.get(index, {})
                   for index, key in self._answer_slots())

    def _advance_gallery(self, now):
        s = self.state
        turns = s.galleries.setdefault(str(self.gallery.start), [s.active])
        if s.index < self.gallery[-1]:
            s.index += 1
            self._start_turn(now)
            return
        self.pause(now)
        missing = any("0" not in s.reveals.get(str(i), {}) for i in self.gallery)
        player = self.next_player() if missing else None
        if player is None:
            turns.append(-1)
            return
        s.passed = turns.copy()
        turns.append(player)
        s.active = player
        self._start_turn(now)

    def _select_starter(self):
        s = self.state
        eligible = sorted((i for i, score in enumerate(s.scores) if score > 0),
                          key=s.scores.__getitem__)
        if self.rule == "finale":
            if not s.final_started and s.final_mode != "custom":
                s.finalists = sorted(eligible, key=s.scores.__getitem__,
                                     reverse=s.final_mode == "top")[:2]
            eligible = [i for i in eligible if i in s.finalists]
        elif self.rule not in ("open deur", "puzzel", "galerij", "collectief geheugen"):
            return
        elif self.round_position != 1:
            return
        if eligible:
            s.active = eligible[0]

    def _finished(self, now):
        s = self.state
        return self.rule == "finale" and (len(s.finalists) != 2 or any(
            (self.time_left(now) if i == s.active else s.scores[i]) <= 0
            for i in s.finalists))

    def reward(self):
        if self.rule == "369":
            return 10 if self.round_position in BONUS_QUESTIONS else 0
        if self.rule == "collectief geheugen":
            used = {change[1] for change in self.state.awards.get(str(self.state.index), {}).values()}
            return next((n for n in range(10, 51, 10) if n not in used), 0)
        return {"open deur": 20, "puzzel": 30, "galerij": 15,
                "finale": -20}.get(self.rule, self.question.points)

    def save(self):
        return {"pack": self.pack.key, "fingerprint": self.pack.fingerprint,
                "session": asdict(self.state)}

    @classmethod
    def restore(cls, packs, saved):
        if saved and (pack := packs.get(saved["pack"])):
            if pack.fingerprint == saved["fingerprint"]:
                game = cls(pack, saved["session"]["names"])
                game.state = Session(**saved["session"])
                if "final_started" not in saved["session"] and game.state.finalists:
                    game.state.final_started = True
                if game.rule == "369":
                    game.state.deadline = None
                if game.rule == "finale" and not game.state.finalists:
                    game.state.deadline = None
                    game._select_starter()
                return game
        if packs:
            return cls(next(iter(packs.values())), ["Speler 1", "Speler 2", "Speler 3"])
        return None

    def time_left(self, now):
        s = self.state
        if s.deadline is not None:
            return max(0, s.deadline - now)
        return s.scores[s.active] if self.pack.start_seconds else s.remaining

    def pause(self, now):
        s = self.state
        if self.pack.start_seconds:
            s.scores[s.active] = self.time_left(now)
        else:
            s.remaining = self.time_left(now)
        s.deadline = None

    def _start_turn(self, now):
        s = self.state
        if (self.pack.start_seconds and s.screen == "question" and self.rule != "369"
                and not self.waiting_for_video
                and not self._finished(now)
                and s.deadline is None and s.scores[s.active] > 0
                and -1 not in self.gallery_turns and self._open_answers()):
            s.deadline = now + s.scores[s.active]

    @property
    def video_intro(self):
        return self.rule in ("open deur", "collectief geheugen") and self.question.kind == "video"

    @property
    def waiting_for_video(self):
        """An opening clip can delay a turn, and a replay can suspend it."""
        s = self.state
        return bool(s.video_token and (
            s.resume_after_replay or (self.video_intro and not s.video_seen and not s.video_handoff)
        ))

    def video_ended(self, token, now, *, skipped=False):
        s = self.state
        if not token or token != s.video_token or s.screen != "question":
            return False
        start_clock = self.waiting_for_video
        s.resume_after_replay = False
        s.video_token = None
        s.video_seen = True
        s.video_paused = False
        s.video_skipped = skipped
        if start_clock:
            if self.pack.start_seconds:
                self._start_turn(now)
            elif s.remaining > 0:
                s.deadline = now + s.remaining
        return True

    def _switch_player(self, player, now):
        s = self.state
        if self.pack.start_seconds:
            s.resume_after_replay = False
        if s.screen == "question" and self.video_intro:
            s.video_handoff = True
        s.active = player
        self._start_turn(now)

    def adjust(self, player, amount, now):
        s = self.state
        if not self.pack.start_seconds:
            s.scores[player] += amount
            return
        running = player == s.active and s.deadline is not None and s.deadline > now
        if player == s.active:
            self.pause(now)
        s.scores[player] = max(0, s.scores[player] + amount)
        if running and s.scores[player]:
            s.deadline = now + s.scores[player]

    def next_attempt(self):
        s = self.state
        if self.rule == "369" and len(s.passed) + 1 < len(s.names):
            return (s.active + 1) % len(s.names)
        return None

    def next_player(self):
        s = self.state
        if self.rule == "369":
            return None
        players = s.finalists if self.rule == "finale" else range(len(s.names))
        candidates = [i for i in players
                      if i != s.active and i not in s.passed and s.scores[i] > 0]
        return min(candidates, key=s.scores.__getitem__, default=None)

    def apply(self, action, args, now):
        """Apply an action and report a verdict only for a newly judged answer."""
        s, q = self.state, self.question
        value = args.get("value")
        if action == "screen" and value in ("final_review", "winner"):
            if not (self.rule == "finale" and s.final_started and len(s.finalists) == 2
                    and (self._finished(now) or s.screen == "final")):
                raise ValueError("De finale is nog bezig")
            self.pause(now)
            s.final_review = value == "final_review"
            return
        if s.final_review:
            raise ValueError("Sluit eerst de laatste vraag")
        if s.screen == "review" and action not in ("review", "screen", "move"):
            raise ValueError("Sluit eerst de oplossingen")
        if action == "review" and self.memory:
            s.review_index = number(value, 0, len(self.gallery) - 1)
            self.pause(now)
            # Once the solutions are visible, remaining recall turns are closed.
            if -1 not in self.gallery_turns:
                self.gallery_turns.append(-1)
            s.screen = "review"
        elif action == "finalists" and self.rule == "finale" and not s.final_started:
            if value in ("top", "bottom"):
                s.final_mode = value
            elif isinstance(value, list) and len(value) == 2:
                pair = [number(i, 0, len(s.names) - 1) for i in value]
                if pair[0] == pair[1] or any(s.scores[i] <= 0 for i in pair):
                    raise ValueError("Kies twee verschillende spelers met speeltijd")
                s.final_mode, s.finalists = "custom", pair
            else:
                raise ValueError("Kies twee finalisten")
            self._select_starter()
            s.screen = "round"
        elif action == "active":
            player = number(value, 0, len(s.names) - 1)
            if self.gallery_turns and player != s.active:
                raise ValueError("Gebruik Pas om de galerij door te spelen")
            if self.rule == "finale" and player not in s.finalists:
                raise ValueError("Kies een finalist")
            if player != s.active:
                if self.pack.start_seconds:
                    self.pause(now)
                    s.passed.clear()
                self._switch_player(player, now)
            if s.screen == "title":
                s.screen = "round"
        elif action == "adjust":
            player = number(args.get("player"), 0, len(s.names) - 1)
            self.adjust(player, number(value, -999, 999), now)
            if self.rule == "finale" and not s.final_started:
                self._select_starter()
            if self._finished(now):
                self.pause(now)
        elif action == "move":
            index = number(value, 0, len(self.pack.questions) - 1)
            self.pause(now)
            if (self.rule == "369" and index == s.index + 1
                    and self.pack.questions[index].round_number == q.round_number):
                owner = s.reveals.get(str(s.index), {}).get("0")
                if owner is not None:
                    s.active = owner if owner >= 0 else (s.active + 1) % len(s.names)
            s.index = index
            s.video_token = None
            s.resume_after_replay = False
            s.video_seen = False
            s.video_handoff = False
            s.video_paused = s.video_skipped = False
            self._select_starter()
            s.passed.clear()
            turns = self.gallery_turns
            if turns:
                s.active = turns[-2] if turns[-1] == -1 else turns[-1]
                s.passed = turns[:-1]
                if self.memory:
                    s.index = self.gallery[-1]
            s.remaining, s.deadline = self.question.seconds, None
            new_round = q.round_number != self.question.round_number
            choose_pair = self.rule == "finale" and not s.final_started
            s.screen = "round" if new_round or choose_pair else "scores"
        elif action == "screen" and value in ("title", "scores", "round", "question", "final"):
            if value == "question" and self.rule == "finale" and not s.final_started:
                self._select_starter()
                if self._finished(now):
                    raise ValueError("Kies twee finalisten met speeltijd")
                s.final_started = True
            s.screen = value
            if value == "question":
                if q.kind == "video" and not s.video_seen and not s.video_token:
                    s.video_token = secrets.token_urlsafe()
                if self.gallery:
                    s.galleries.setdefault(str(self.gallery.start), [s.active])
                self._start_turn(now)
            else:
                s.video_token = None
                s.resume_after_replay = False
                s.video_paused = False
                self.pause(now)
        elif action == "replay" and q.kind == "video" and (
            s.screen == "question" or (s.video_seen and s.screen in ("scores", "round"))
        ):
            # Restarting the same replay must preserve the original resume decision.
            if s.deadline is not None and s.deadline > now:
                self.pause(now)
                s.resume_after_replay = True
            s.screen = "question"
            s.replay += 1
            s.video_paused = s.video_skipped = False
            s.video_token = secrets.token_urlsafe()
        elif s.screen != "question" and not (
            self.rule == "369" and s.screen in ("round", "scores")
            and action in ("award", "reveal")
        ):
            raise ValueError("Toon eerst de vraag")
        elif action == "pass" and self.pack.start_seconds:
            if self.gallery:
                if -1 not in self.gallery_turns:
                    self._advance_gallery(now)
                return
            if self._finished(now):
                raise ValueError("De finale is afgelopen")
            player = self.next_player()
            if player is None:
                raise ValueError("Geen andere spelers meer voor deze vraag")
            self.pause(now)
            s.passed.append(s.active)
            self._switch_player(player, now)
        elif action in ("award", "reveal"):
            slots = self._answer_slots()
            index, key = slots[number(value, 0, len(slots) - 1)]
            shown = s.reveals.setdefault(index, {})
            awards = s.awards.setdefault(index, {})
            undo = key in shown
            if key in shown:
                # Undo exactly the original award, even after changing players.
                owner = shown.pop(key)
                if owner >= 0:
                    target, delta = awards.pop(key, (owner, q.points))
                    self.adjust(target, -delta, now)
            elif action == "reveal" and (player := self.next_attempt()) is not None:
                # Fout passes this question around the table before revealing it.
                s.passed.append(s.active)
                self._switch_player(player, now)
                return "wrong"
            elif action == "award":
                if -1 in self.gallery_turns:
                    raise ValueError("De galerij is afgelopen")
                if self._finished(now):
                    raise ValueError("De finale is afgelopen")
                if self.pack.start_seconds and not self.time_left(now):
                    raise ValueError("De speeltijd is op. Kies een andere speler.")
                target, delta = s.active, self.reward()
                if self.rule == "finale":
                    target = next(i for i in s.finalists if i != s.active)
                    delta = max(-s.scores[target], delta)
                awards[key] = [target, delta]
                shown[key] = s.active
                self.adjust(target, delta, now)
            else:
                shown[key] = -1
            if self.gallery and not self.memory and not undo:
                self._advance_gallery(now)
            elif self.pack.start_seconds and (not self._open_answers() or self._finished(now)):
                self.pause(now)
            if not undo:
                if action == "award":
                    return "correct"
                if self.rule == "369":
                    return "wrong"
        elif action == "clock":
            if self.waiting_for_video:
                raise ValueError("Geen speeltijd in deze fase")
            if self.pack.start_seconds:
                if self.rule == "369" or self._finished(now):
                    raise ValueError("Geen speeltijd in deze fase")
                if not self.time_left(now):
                    raise ValueError("De speeltijd is op")
                if s.deadline is None:
                    self._start_turn(now)
                else:
                    self.pause(now)
            elif s.deadline is None:
                s.deadline = now + (s.remaining or q.seconds)
            elif s.deadline <= now:
                s.deadline = now + q.seconds
            else:
                s.remaining, s.deadline = s.deadline - now, None
        elif action == "reset_clock" and not self.pack.start_seconds:
            s.resume_after_replay = False
            s.remaining, s.deadline = q.seconds, None
        elif action == "video_volume" and s.video_token:
            s.video_volume = number(value, 0, 100)
        elif action == "video_mute" and s.video_token:
            s.video_muted = bool(number(value, 0, 1))
            # A local click or autoplay policy may have changed the TV independently.
            s.video_mute_id += 1
        elif action in ("video_pause", "video_resume", "video_skip") and s.video_token:
            if action == "video_skip":
                self.video_ended(s.video_token, now, skipped=True)
            else:
                s.video_paused = action == "video_pause"
        else:
            raise ValueError("Ongeldige actie")

    def snapshot(self, host, now):
        s, q = self.state, self.question
        remaining = self.time_left(now)
        scores = s.scores.copy()
        if self.pack.start_seconds:
            scores[s.active] = remaining
            scores = [ceil(score) for score in scores]
        result = {
            "title": self.pack.title, "names": s.names, "scores": scores,
            "timed": bool(self.pack.start_seconds),
            "active": s.active, "screen": s.screen, "index": s.index,
            "total": len(self.pack.questions), "round": q.round_number,
            "category": q.category,
        }
        if s.screen in ("round", "question", "scores") and self.rule == "369":
            result["bonus_questions"] = list(BONUS_QUESTIONS)
            result["round_size"] = sum(item.round_number == q.round_number for item in self.pack.questions)
            if s.screen != "round":
                result["round_position"] = self.round_position
        if host:
            result["pack"] = self.pack.key
            if s.video_seen and s.screen in ("scores", "round"):
                result["video_seen"] = True
            if self.rule == "369":
                result["next_attempt"] = self.next_attempt()
            result["next_player"] = self.next_player() if self.pack.start_seconds and not self._finished(now) else None
        if self.rule == "finale":
            result.update(finalists=s.finalists, finished=self._finished(now),
                          final_mode=s.final_mode, choose_finalists=not s.final_started)
            if s.final_review:
                result.update(screen="final_review", prompt=q.prompt, running=False,
                              answers=[self._answer_view(str(s.index), str(i), True)
                                       for i in range(len(q.answers))])
                return result
            # Keep the quizmaster's question available for scoring corrections.
            if not host and s.final_started and len(s.finalists) == 2 and result["finished"]:
                result["screen"] = "final"
                return result
        if s.screen == "review":
            picture = self.media_question
            result.update(gallery=True, gallery_done=True, gallery_start=self.gallery.start,
                          review_index=s.review_index, kind=picture.kind, prompt=picture.answers[0],
                          answers=[], clues=[], replay=s.replay, points=0)
            return result
        if host or s.screen == "question":
            if self.waiting_for_video:
                result["waiting_video"] = True
            shown = s.reveals.get(str(s.index), {})
            if self.gallery:
                result.update(gallery=True, memory=self.memory,
                              gallery_done=self.gallery_done,
                              gallery_locked=bool(self.gallery_turns),
                              gallery_start=self.gallery.start)
                if host and not self.memory and s.index < self.gallery[-1]:
                    result["next_player"] = None
            result.update(
                prompt="" if self.memory else q.prompt,
                kind=None if self.memory else q.kind, replay=s.replay, points=self.reward(),
                untimed=self.rule == "369",
                seconds=max(self.pack.start_seconds, remaining) if self.pack.start_seconds else q.seconds,
                running=s.deadline is not None and remaining > 0, remaining=remaining,
                clues=q.clues,
                groups=[group if str(group) in shown else None for group in q.groups],
                answers=[self._answer_view(index, key, host) for index, key in self._answer_slots()],
            )
            if s.video_token:
                result.update(video_live=True, video_paused=s.video_paused,
                              video_volume=s.video_volume, video_muted=s.video_muted,
                              video_mute_id=s.video_mute_id)
            if not host and q.kind == "video":
                if s.video_token:
                    result["video_token"] = s.video_token
                    del result["prompt"]
                    result.update(answers=[], clues=[], groups=[])
                else:
                    result.update(video_complete=True, video_skipped=s.video_skipped)
            if not host and self.rule == "galerij" and q.kind == "image" and not self.memory:
                result.update(gallery=True, prompt="")
        return result

    def _answer_view(self, index, key, host):
        owner = self.state.reveals.get(index, {}).get(key)
        award = self.state.awards.get(index, {}).get(key)
        answer = self.pack.questions[int(index)].answers[int(key)]
        return {"text": answer if host or owner is not None else None,
                "owner": owner, "change": award[1] if award else None}
