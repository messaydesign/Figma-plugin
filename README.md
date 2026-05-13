# Token Engine by Messay Denbel

Token Engine by Messay Denbel is a Figma plugin for importing JSON design tokens into Figma variables and styles.

## Files

- `manifest.json` - Figma plugin manifest.
- `code.js` - Plugin controller that parses JSON and creates Figma variables/styles.
- `ui.html` - Plugin interface.
- `logo 64.png` - In-plugin logo used in the UI.
- `plugin-icon-128.png` - Community publishing icon generated from the 64px logo.

## What It Does

- Creates Figma variable collections from pasted JSON.
- Creates variables from token paths, such as `radius/md`.
- Supports number, color, boolean, and string variables.
- Supports aliases like `{color.brand.primary}`.
- Supports simple math like `8 * 2`.
- Supports color values in hex, RGB/RGBA, and HSL/HSLA.
- Attempts to create color, typography, and effect styles when token data matches those categories.

## Example Token JSON

```json
{
  "radius": {
    "none": {
      "$type": "number",
      "$value": 0,
      "description": "Sharp corners"
    },
    "md": {
      "$type": "number",
      "$value": 8,
      "description": "Standard base"
    },
    "full": {
      "$type": "number",
      "$value": 9999,
      "description": "Pill / Circular shapes"
    }
  }
}
```

This creates:

```text
radius/none
radius/md
radius/full
```

## Local Testing

1. Open the Figma desktop app.
2. Open or create a Figma design file.
3. Go to `Plugins > Development > Import plugin from manifest...`.
4. Select `style importer /manifest.json`.
5. Run `Token Engine by Messay Denbel` from `Plugins > Development`.
6. Paste token JSON and click `Sync Tokens`.

## Publishing Checklist

Before publishing:

- Test with valid token JSON.
- Confirm `manifest.json` has `networkAccess.allowedDomains` set to `["none"]`.
- Confirm `enableProposedApi` is `false`; proposed APIs do not work in published plugins.
- Use `plugin-icon-128.png` as the Community plugin icon.
- Prepare a thumbnail image or video for the Community listing.
- Prepare a short tagline, full description, category, and support contact.

## Suggested Community Listing Copy

### Name

Token Engine by Messay Denbel

### Tagline

Import JSON design tokens into Figma variables.

### Description

Token Engine by Messay Denbel helps design system builders turn JSON tokens into Figma variables and styles. Paste token JSON, choose a variable collection name, and sync radius, spacing, color, typography, and effect tokens into your Figma file.

The plugin supports plain token values, `$value` / `$type` token objects, simple math, and token aliases.

### Category

Design tools or Software development.

## Publishing Steps

1. Open the Figma desktop app.
2. Open any Figma design file.
3. Go to `Plugins > Manage plugins`.
4. Find `Token Engine by Messay Denbel` under development plugins.
5. Open the plugin menu and choose `Publish`.
6. Fill out the plugin name, tagline, description, and category.
7. Upload `plugin-icon-128.png` as the plugin icon.
8. Add a thumbnail image or video for the listing.
9. Complete the data security disclosure if Figma asks for it.
10. Add a support contact.
11. Review network access. This plugin should show no external network access.
12. Submit the plugin for review.

## Notes

The Figma Community publish flow uses an uploaded icon in the publishing modal. The icon is not controlled by a `manifest.json` icon field.
