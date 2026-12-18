# Recap

**Your year in the One Piece Card Game, round by round.**

Recap turns your Bandai TCG+ history into a season map, a breakdown of your results, and a card you can share. It runs in desktop Chrome and Firefox. You only need your existing TCG+ account.

**Recap 1.2.1** adds automatic TCG+ membership lookup for optional community sharing on desktop Chrome. You can edit your results directly in the Events table. [Full changelog](CHANGELOG.md)

## Already have Recap?

**[Update to 1.2.1 in three steps](UPDATE.md)**

1. [Download the update](https://github.com/flxwfps/Recap/archive/refs/heads/main.zip) and unzip it. On Firefox, copy `firefox/manifest.json` over the extracted folder’s top-level `manifest.json` before continuing.
2. Copy the files **inside** the new folder into your existing Recap folder. Choose **Replace** when asked.
3. Click **Reload** beside Recap in [Chrome](UPDATE.md#chrome) or [Firefox](UPDATE.md#firefox).

**Keep your original folder and extension installed** so your saved edits stay available. [Need help finding that folder?](UPDATE.md#find-your-folder)

## Install Recap

**[Download Recap](https://github.com/flxwfps/Recap/archive/refs/heads/main.zip)** · **[Chrome](#install-in-chrome)** · **[Firefox](#install-in-firefox)** · [See screenshots](#explore-your-season)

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

Before loading, copy `firefox/manifest.json` over the top-level `manifest.json` beside `src` and `icons`. Use a separate extracted folder if you also run Chrome. Repeat this copy for each new download.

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

## Check your results

After syncing, open **My Stats**. You can edit results directly in the Events table.

- **Dropped early?** Choose **Edit result → Dropped** and select the last round you played. That round counts. Later rounds are excluded. Choose **Played through** to undo a drop.
- **Didn't attend?** Choose **Edit result → Did not attend → Exclude event**. Restore it from **Did not attend** at the bottom of My Stats.
- **Missing a tournament?** Copy the event link from **My Events** on TCG+. In **My Stats**, choose **Manual import** just above Events, paste the link and select **Preview event**. Check the record and tournament type before choosing **Add event**. This works for current-year One Piece events listed on your account with recorded rounds, including tournaments missed by automatic filters.

### Record a Top Cut

If TCG+ lists you in the top 64 at a Regional or Championship Finals (Nationals), **Add Top Cut** is available under the event name. Only use it if you actually played in the playoffs. Your placement alone does not change your results. Select the last Swiss round and enter each best-of-three score from your perspective. A win opens the next round. A loss sets your finishing bracket. The editor assumes single elimination from Top 32 without playoff byes.

For example, a 10–0 Swiss run followed by a 1–2 loss in the Round of 32 gives you **10–1 overall and a Top 32 finish**. Recap replaces any rounds already imported after Swiss. If you know your exact place, enter it for My Stats. The card shows the bracket. Choose **Edit Top Cut → Reset to TCG+** to undo.

My Stats shows separate Swiss and Top Cut records once you confirm a Top Cut.

## Share your 2026 results (optional)

On desktop Chrome, open **My Stats → Share 2026 stats (optional)**. Recap may open a TCG+ tab to match your nickname and read your membership number. If the number is missing, choose **Open TCG+**, sign in to the matching account and reopen sharing.

Check your name, number and results under **Review events**. Tick **These are my results** and click **Share 2026 results**. Allow access to recap.laughtale.ca if prompted. Syncing alone never submits results. Firefox users can still make cards and export CSVs.

The developer can see individual submissions. Only group stats may be published. Share again to replace your results or delete them from the same browser profile before uninstalling. [Privacy details](PRIVACY.md)

## Which events count?

Recap covers the current calendar year of English-language One Piece Card Game events with at least one round played.

| Included automatically | Excluded from automatic sync |
| --- | --- |
| Regionals, Treasure Cups, Extra Grand Battles (including Extra Regulation), Championship Finals, Last Chance Qualifiers, Flame-Flame Fruit Coliseum | Locals, release events, store championships, store-level cups and battles, pre-regionals, online events and other side events |

Byes appear in your round history and do not affect your record or win rate. An event without a verified location still counts toward your results. See [map coverage and credits](MAP-DATA.md).

## Common questions

**Will my edits survive an update?**

Keep the same installation and browser profile. Recap saves corrections by display name, year and event ID. For Chrome, replace the files in the existing folder and click **Reload**. Removing the extension or clearing its storage can erase edits. CSV exports include original and adjusted results but cannot restore settings.

**Can I use my own image?**

Choose a JPG, PNG or WebP in the card editor. The image is cropped to 16:9 and included in your exported card. It stays on your device. Choose **Reset** or reload the editor to restore the original artwork.

## Support Recap

Recap is free. If you enjoyed seeing your season come together, you can [buy me a coffee on Ko-fi](https://ko-fi.com/flxfps).

## Feedback

Recap is an independent project and is not affiliated with Bandai. It uses an unofficial TCG+ API that may change without notice. Recap has not had an independent security audit.

When [reporting a problem](https://github.com/flxwfps/Recap/issues/new), include your browser version, Recap version, and what happened. Keep account details, sign-in information, exports, and unredacted screenshots out of public issues.

[MIT License](LICENSE) · [Privacy](PRIVACY.md) · [Map data](MAP-DATA.md)
