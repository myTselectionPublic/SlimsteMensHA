"""Shared titles for the config entry and Lovelace panels."""

TITLES = {
    "en": "The smartest in the world",
    "nl": "De slimste mens ter wereld",
    "fr": "Le plus malin du monde",
}


def system_language(hass):
    """Use one language for all players sharing a question set."""
    language = getattr(hass.config, "language", None)
    if not isinstance(language, str):
        return "en"
    code = language.lower().replace("_", "-").split("-")[0]
    return code if code in TITLES else "en"
