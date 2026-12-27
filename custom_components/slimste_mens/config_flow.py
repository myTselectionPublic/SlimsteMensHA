"""UI setup for the shared home quiz."""

from homeassistant import config_entries

from . import DOMAIN
from .language import TITLES, system_language


class QuizConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """One shared game per Home Assistant instance."""

    VERSION = 1

    async def async_step_user(self, user_input=None):
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        if user_input is None:
            return self.async_show_form(step_id="user")
        return self.async_create_entry(title=TITLES[system_language(self.hass)], data={})

    async def async_step_import(self, user_input):
        """Migrate the original YAML activation to the same entry."""
        return await self.async_step_user({})
