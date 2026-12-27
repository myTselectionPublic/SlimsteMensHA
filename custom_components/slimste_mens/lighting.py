"""Optional game lighting, controlled once per session by Home Assistant."""

import asyncio
import logging
from time import time

from homeassistant.helpers.state import async_reproduce_state

_LOGGER = logging.getLogger(__name__)
COLOR_MODES = {"rgb", "rgbw", "rgbww", "hs", "xy"}
PLAYERS = (
    (30, 140, 255), (240, 65, 175), (0, 215, 180),
    (140, 65, 255), (255, 115, 40), (155, 220, 35),
)
GOLD = (255, 172, 25)
GREEN = (20, 255, 85)
RED = (255, 35, 18)
AMBER = (255, 90, 0)


def cue(game, now, feedback=None):
    """Return RGB, brightness percentage and seconds until the next change."""
    if not game:
        return (160, 48, 240), 40, None
    state = game.state
    if state.screen == "final" or (state.final_started and game._finished(now)):
        return GOLD, 75, None
    if feedback:
        return feedback, 70, 1.4
    if state.screen == "title":
        return (240, 25, 68), 50, None
    if state.screen == "round":
        return (160, 48, 240), 55, None
    if state.screen != "question":
        return (45, 80, 255), 40, None
    if state.video_token and not state.video_paused:
        return (65, 45, 180), 18, None
    if state.deadline is None:
        if game.rule == "369":
            return PLAYERS[state.active], 55, None
        return (60, 110, 255), 35, None
    left = game.time_left(now)
    if left <= 0:
        return RED, 55, None
    if left <= 5:
        return AMBER, 65, left
    return PLAYERS[state.active], 55, left - 5


class GameLights:
    """Serialize light calls, coalescing rapid updates without delaying play."""

    def __init__(self, hass):
        self.hass = hass
        self.selected = ()
        self.original = {}
        self.timer = None
        self.worker = None
        self.target = None
        self.last = None

    def select(self, ids):
        if not isinstance(ids, list) or not all(isinstance(i, str) for i in ids):
            raise ValueError("Kies beschikbare kleurenlampen.")
        selection = tuple(dict.fromkeys(ids))
        additions = {}
        for entity_id in selection:
            if entity_id in self.selected:
                continue
            state = self.hass.states.get(entity_id)
            if (not entity_id.startswith("light.") or not state
                    or state.state not in ("on", "off")
                    or COLOR_MODES.isdisjoint(state.attributes.get("supported_color_modes") or ())):
                raise ValueError("Kies beschikbare kleurenlampen.")
            if entity_id not in self.original:
                additions[entity_id] = state
        self.original.update(additions)
        self.selected = selection

    def update(self, game, feedback=None):
        if self.timer:
            self.timer.cancel()
            self.timer = None
        if self.selected:
            rgb, brightness, delay = cue(game, time(), feedback)
            self.target = (self.selected, rgb, brightness)
            if delay is not None:
                self.timer = asyncio.get_running_loop().call_later(delay, self.update, game)
        else:
            self.target = None
        if not self.original or (self.last == self.target and len(self.original) == len(self.selected)):
            return
        if self.worker is None or self.worker.done():
            self.worker = self.hass.async_create_task(self._flush())

    async def _flush(self):
        while True:
            removed = self.original.keys() - set(self.selected)
            if removed:
                try:
                    await async_reproduce_state(self.hass, [self.original[i] for i in removed])
                except Exception:
                    _LOGGER.exception("Could not restore quiz lights %s", removed)
                for entity_id in removed.difference(self.selected):
                    self.original.pop(entity_id)
                self.last = None
                continue
            if self.target is None or self.target == self.last:
                return
            target = self.target
            ids, rgb, brightness = target
            try:
                await self.hass.services.async_call(
                    "light", "turn_on",
                    {"entity_id": list(ids), "rgb_color": list(rgb),
                     "brightness_pct": brightness, "transition": 0.4},
                    blocking=True,
                )
            except Exception:
                _LOGGER.exception("Could not set quiz lights %s", ids)
                if self.target == target:
                    self.last = None
                    return
            self.last = target

    async def stop(self):
        self.select([])
        self.update(None)
        if self.worker:
            await self.worker
