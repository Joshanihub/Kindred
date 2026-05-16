# Translations Tracking

This file tracks the status of language translations across the application's 61 supported locales.

All `messages/*.json` files have been successfully created and structured with the exact same keys as `en.json`. However, many languages currently use the English text as a fallback placeholder.

## Fully Translated (Or In Progress)
- `en.json` (Source of truth)
- `de.json` (German - partial, script running)
- `it.json` (Italian - script running)
- `gl.json` (Galician - script running)

## TODO: Require Native Translation Updates
The following locales currently contain English placeholder strings and need to be properly translated:

### European Languages
- `es` (Español)
- `fr` (Français)
- `pt` (Português)
- `pl` (Polski)
- `nl` (Nederlands)
- `el` (Ελληνικά)
- `cs` (Čeština)
- `sv` (Svenska)
- `no` (Norsk)
- `da` (Dansk)
- `eu` (Euskara)
- `ca` (Català)

### Asian Languages
- `zh-CN` (简体中文)
- `zh-TW` (繁體中文)
- `ja` (日本語)
- `ko` (한국어)
- `hi` (हिन्दी)
- `bn` (বাংলা)
- `th` (ไทย)
- `vi` (Tiếng Việt)
- `id` (Bahasa Indonesia)
- `fil` (Filipino)
- `my` (မြန်မာ)
- `km` (ខ្មែរ)
- `lo` (ລາວ)
- `si` (සිංහල)
- `ta` (தமிழ்)
- `te` (తెలుగు)
- `mr` (मराठी)
- `tl` (Tagalog)
- `ms` (Bahasa Melayu)
- `pa` (ਪੰਜਾਬੀ)
- `gu` (ગુજરાતી)
- `kn` (ಕನ್ನಡ)
- `ml` (മലയാളം)

### Middle Eastern & African
- `ar` (العربية)
- `ar-EG` (العربية - مصر)
- `ar-SA` (العربية - السعودية)
- `ar-AE` (العربية - الإمارات)
- `ar-MA` (العربية - المغرب)
- `he` (עברית)
- `fa` (فارسی)
- `tr` (Türkçe)
- `ur` (اردو)
- `sw` (Kiswahili)
- `am` (አማርኛ)
- `so` (Soomaali)
- `ny` (Chichewa)

### Other Languages
- `ru` (Русский)
- `uk` (Українська)
- `ro` (Română)
- `hu` (Magyar)
- `hr` (Hrvatski)
- `qu` (Runasimi)
- `ay` (Aymar aru)
- `gn` (Avañe'ẽ)

## Next Steps
To translate these languages automatically, you can run the provided translation script:
```bash
node scripts/translate_locales.mjs
```
*Note: You can modify the script to iterate through the rest of the languages.*
