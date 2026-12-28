"""Register the packaged Lovelace views, including the Cast target."""

from homeassistant.components import frontend
from homeassistant.components.lovelace.const import LOVELACE_DATA
from homeassistant.components.lovelace.dashboard import LovelaceYAML

from .language import system_language

RESOURCE = "/slimste_mens/cards.js"
MODULE = RESOURCE + "?v=2.1.8&source=slimste_mens"


class Dashboards:
    """Track only panels and resources owned by this integration."""

    def __init__(self, hass):
        self.hass = hass
        self.lovelace = hass.data[LOVELACE_DATA]
        self.panels = {}
        self.resource = None

    async def register(self):
        resources = self.lovelace.resources
        if not resources.loaded:
            await resources.async_load()
            resources.loaded = True
        items = resources.async_items()
        existing = next((r for r in items if r["url"].split("?")[0] == RESOURCE), None)
        if existing and "source=slimste_mens" in existing["url"]:
            if existing["url"] != MODULE and hasattr(resources, "async_update_item"):
                existing = await resources.async_update_item(existing["id"], {"url": MODULE})
            self.resource = existing
        elif not existing:
            if hasattr(resources, "async_create_item"):
                self.resource = await resources.async_create_item(
                    {"res_type": "module", "url": MODULE}
                )
            else:
                # YAML mode uses a list in memory. Never edit configuration.yaml.
                self.resource = {"type": "module", "url": MODULE}
                items.append(self.resource)

        language = system_language(self.hass)
        panels = {
            "host": ("Smartest Quizmaster", "mdi:microphone"),
            "tv": ("Smartest TV Quiz", "mdi:television-play"),
        }
        for key, (title, icon) in panels.items():
            path = f"slimste-mens-{key}"
            if path in self.lovelace.dashboards or frontend.async_panel_exists(self.hass, path):
                continue  # Preserve existing user-configured dashboards.
            suffix = f"_{language}" if language == "fr" or (language == "en" and key == "tv") else ""
            config = {
                "mode": "yaml", "icon": icon, "title": title,
                "show_in_sidebar": key != "tv", "require_admin": key == "host",
                "filename": f"custom_components/slimste_mens/{key}{suffix}.yaml",
            }
            dashboard = LovelaceYAML(self.hass, path, config)
            self.lovelace.dashboards[path] = self.panels[path] = dashboard
            frontend.async_register_built_in_panel(
                self.hass, "lovelace", frontend_url_path=path,
                sidebar_title=title if config["show_in_sidebar"] else None,
                sidebar_icon=icon if config["show_in_sidebar"] else None,
                require_admin=config["require_admin"],
                config={"mode": "yaml"},
            )

    async def unregister(self):
        for path, dashboard in self.panels.items():
            if self.lovelace.dashboards.get(path) is dashboard:
                self.lovelace.dashboards.pop(path)
                frontend.async_remove_panel(self.hass, path)
        self.panels.clear()
        resources = self.lovelace.resources
        if self.resource and self.resource in resources.async_items():
            if hasattr(resources, "async_delete_item"):
                await resources.async_delete_item(self.resource["id"])
            else:
                resources.async_items().remove(self.resource)
        self.resource = None
