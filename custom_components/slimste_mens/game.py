"""One quiz shared by all connected dashboards."""

from dataclasses import asdict, dataclass, field
from math import ceil

from .packs import Pack, items, label, number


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
    passed: list[int] = field(default_factory=list)
    # Each entry maps an answer to a player index, or -1 for a plain reveal.
    reveals: dict[str, dict[str, int]] = field(default_factory=dict)


class Game:
    def __init__(self, pack: Pack, names):
        names = [label(name, 18) for name in items(names, 6)]
        if len(set(name.casefold() for name in names)) != len(names):
            raise ValueError("Kies verschillende namen")
        self.pack = pack
        self.state = Session(names, [pack.start_seconds] * len(names),
                             remaining=pack.questions[0].seconds)

    @property
    def question(self):
        return self.pack.questions[self.state.index]

    def save(self):
        return {"pack": self.pack.key, "fingerprint": self.pack.fingerprint,
                "session": asdict(self.state)}

    @classmethod
    def restore(cls, packs, saved):
        if saved and (pack := packs.get(saved["pack"])):
            if pack.fingerprint == saved["fingerprint"]:
                game = cls(pack, saved["session"]["names"])
                game.state = Session(**saved["session"])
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

    def next_player(self):
        s = self.state
        candidates = [i for i in range(len(s.names))
                      if i != s.active and i not in s.passed and s.scores[i] > 0]
        return min(candidates, key=s.scores.__getitem__, default=None)

    def apply(self, action, args, now):
        s, q = self.state, self.question
        value = args.get("value")
        if action == "active":
            player = number(value, 0, len(s.names) - 1)
            if self.pack.start_seconds and player != s.active:
                self.pause(now)
                s.passed.clear()
            s.active = player
        elif action == "adjust":
            player = number(args.get("player"), 0, len(s.names) - 1)
            self.adjust(player, number(value, -999, 999), now)
        elif action == "move":
            index = number(value, 0, len(self.pack.questions) - 1)
            self.pause(now)
            s.index = index
            s.passed.clear()
            s.remaining, s.deadline = self.question.seconds, None
            s.screen = "scores"
        elif action == "screen" and value in ("title", "scores", "question", "final"):
            s.screen = value
            if value != "question":
                self.pause(now)
        elif s.screen != "question":
            raise ValueError("Toon eerst de vraag")
        elif action == "pass" and self.pack.start_seconds:
            player = self.next_player()
            if player is None:
                raise ValueError("Geen andere spelers meer voor deze vraag")
            self.pause(now)
            s.passed.append(s.active)
            s.active = player
        elif action in ("award", "reveal"):
            key = str(number(value, 0, len(q.answers) - 1))
            shown = s.reveals.setdefault(str(s.index), {})
            if key in shown:
                # Undo exactly the original award, even after changing players.
                owner = shown.pop(key)
                if owner >= 0:
                    self.adjust(owner, -q.points, now)
            elif action == "award":
                if self.pack.start_seconds and not self.time_left(now):
                    raise ValueError("De speeltijd is op. Kies een andere speler.")
                shown[key] = s.active
                self.adjust(s.active, q.points, now)
            else:
                shown[key] = -1
            if self.pack.start_seconds and len(shown) == len(q.answers):
                self.pause(now)
        elif action == "clock":
            if self.pack.start_seconds:
                if not self.time_left(now):
                    raise ValueError("De speeltijd is op")
                if s.deadline is None:
                    s.deadline = now + s.scores[s.active]
                else:
                    self.pause(now)
            elif s.deadline is None:
                s.deadline = now + (s.remaining or q.seconds)
            elif s.deadline <= now:
                s.deadline = now + q.seconds
            else:
                s.remaining, s.deadline = s.deadline - now, None
        elif action == "reset_clock" and not self.pack.start_seconds:
            s.remaining, s.deadline = q.seconds, None
        elif action == "replay" and q.kind == "video":
            s.replay += 1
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
        if host:
            result["pack"] = self.pack.key
            result["next_player"] = self.next_player() if self.pack.start_seconds else None
        if host or s.screen == "question":
            shown = s.reveals.get(str(s.index), {})
            result.update(
                prompt=q.prompt, kind=q.kind, replay=s.replay, points=q.points,
                seconds=max(self.pack.start_seconds, remaining) if self.pack.start_seconds else q.seconds,
                running=s.deadline is not None and remaining > 0, remaining=remaining,
                clues=q.clues,
                groups=[group if str(group) in shown else None for group in q.groups],
                answers=[
                    {"text": answer if host or str(i) in shown else None,
                     "owner": shown.get(str(i))}
                    for i, answer in enumerate(q.answers)
                ],
            )
        return result
