# Recap

**Your year in the One Piece Card Game, round by round.**

Recap turns your Bandai TCG+ history into a season map, a breakdown of your results, and a card you can share. It runs in desktop Chrome and Firefox. You only need your existing TCG+ account.

## Install Recap

**[Download v1.0.0](https://github.com/flxwfps/Recap/archive/refs/tags/v1.0.0.zip)** · **[Chrome](#install-in-chrome)** · **[Firefox](#install-in-firefox)** · [See screenshots](#explore-your-season)

> [!IMPORTANT]
> **Recap can sync automatically when you visit TCG+ while signed in.** It reads your display name and uses your existing sign-in token to request results from Bandai. Results stay in your browser profile after sign-out. Use a separate profile for each player. [Read the privacy policy](PRIVACY.md).

**One download works for both browsers.** Extract the ZIP linked above and open the folder containing `manifest.json`. No build tools are needed.

### Install in Chrome

Desktop Chrome 121 or newer

1. Paste `chrome://extensions` into the address bar and press **Enter**.
2. Turn on **Developer mode** in the upper right.
3. Click **Load unpacked** and select the **folder** containing `manifest.json`.

Keep the folder in place. To update, replace its contents with the latest files and click **Reload** on the Recap tile. [Start your first sync →](#your-first-sync)

### Install in Firefox

Desktop Firefox 140 or newer

> [!NOTE]
> This build is unsigned. Firefox removes it on restart, so you’ll need to repeat these steps each time you reopen Firefox.

1. Paste `about:debugging#/runtime/this-firefox` into the address bar and press **Enter**.
2. Click **Load Temporary Add-on**.
3. Select the **file** named `manifest.json` in the extracted folder.

### Your first sync

Open or refresh [Bandai TCG+](https://www.bandai-tcg-plus.com/), sign in, and open **Recap** from the Extensions menu. If your results are more than 10 minutes old, visiting TCG+ starts a new sync. You can also choose **Sync now** after the cooldown.

## Explore your season

![A 2026 recap card showing a 104–54 record, a 65.8% win rate and three top finishes](docs/card.png)

- **My stats** shows every round. Filter by event type, review your finishes, or export a CSV.
- **Season story** maps your tournament stops and shows how your win rate changes from round to round. Use the arrow keys to move between chapters.
- **Make recap card** highlights your best three finishes. Change the name, choose a background, then copy the card or download a PNG.

![Season story showing 18 tournaments across nine cities in Canada and the United States](docs/story.png)

## Which events count?

Recap covers the current calendar year of English-language One Piece Card Game events with at least one round played.

| Included | Excluded |
| --- | --- |
| Regionals, Treasure Cups, Extra Grand Battles (including Extra Regulation), Championship Finals, Last Chance Qualifiers, Flame-Flame Fruit Coliseum | Locals, release events, store championships, store-level cups and battles, pre-regionals, online events and other side events |

Byes appear in your round history and do not affect your record or win rate. An event without a verified location still counts toward your results. See [map coverage and credits](MAP-DATA.md).

## Common questions

**I dropped early. How do I correct my record?**

In **My stats**, open the event’s **•••** menu, choose **Mark as dropped**, and select the last round you played. That round counts. Later rounds are excluded. Selecting the final round changes only your placement to DNF. CSV exports include both original and adjusted results.

**I registered but didn’t attend. Can I hide the event?**

Choose **Mark as dropped → Did not attend → Exclude event**. You can restore it under **Did not attend** at the bottom of My stats.

**Can I use my own image?**

Choose a JPG, PNG or WebP in the card editor. The image is cropped to 16:9 and included in your exported card. It stays on your device. Choose **Reset** or reload the editor to restore the original artwork.

## Support Recap

Recap is free. If you enjoyed seeing your season come together, you can [buy me a coffee on Ko-fi](https://ko-fi.com/flxfps).

## Feedback

Recap is an independent project and is not affiliated with Bandai. It uses an unofficial TCG+ API that may change without notice. Recap has not had an independent security audit.

When [reporting a problem](https://github.com/flxwfps/Recap/issues/new), include your browser version, Recap version, and what happened. Keep account details, sign-in information, exports, and unredacted screenshots out of public issues.

[MIT License](LICENSE) · [Privacy](PRIVACY.md) · [Map data](MAP-DATA.md)
