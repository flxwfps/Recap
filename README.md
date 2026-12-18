# Recap

**Your year in the One Piece Card Game, round by round.**

Recap turns your Bandai TCG+ history into a season map, a breakdown of your results, and a card you can share. It runs in desktop Chrome and Firefox. You only need your existing TCG+ account.

**New in 1.2 for desktop Chrome** · After syncing, open **My Stats → Share 2026 stats (optional)**. Check the suggested membership number or enter yours if blank, review the data, consent and allow access to recap.laughtale.ca. The developer can see your name, number and event results. Numbers are self-reported. Only group statistics may be published. Sync never uploads results. Use the same browser profile to update or delete before uninstalling. Lost browser storage means losing your management key. [Privacy details](PRIVACY.md)

**New in 1.1** · Add Top Cut scores, import missing events and review your season before sharing. [Full changelog](CHANGELOG.md)

## Already have Recap?

**[Update to 1.2 in three steps](UPDATE.md)**

1. [Download the update](https://github.com/flxwfps/Recap/archive/refs/heads/main.zip) and unzip it.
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

After syncing, open **My Stats → Review events**. Recap puts new tournaments, possible Top Cuts and events ending in consecutive losses first. You decide what needs correcting.

- **Dropped early?** Choose **Edit result → Dropped** and select the last round you played. That round counts. Later rounds are excluded. Choose **Played through** to undo a drop.
- **Didn't attend?** Choose **Edit result → Did not attend → Exclude event**. Restore it from **Did not attend** at the bottom of My Stats.
- **Missing a tournament?** Copy the event link from **My Events** on TCG+. In **My Stats**, choose **Manual import**, paste the link and select **Preview event**. Check the record and tournament type before choosing **Add event**. This works for current-year One Piece events listed on your account with recorded rounds, including tournaments missed by automatic filters.

### Record a Top Cut

If TCG+ lists you in the top 32 at a Regional or Championship Finals (Nationals), choose **Top Cut** under the event name. Select the last Swiss round and enter each best-of-three score from your perspective. A win opens the next round. A loss sets your finishing bracket. The editor assumes single elimination from Top 32 without playoff byes.

For example, a 10–0 Swiss run followed by a 1–2 loss in the Round of 32 gives you **10–1 overall and a Top 32 finish**. Recap replaces any rounds already imported after Swiss. If you know your exact place, enter it for My Stats. The card shows the bracket. Choose **Edit Top Cut → Reset to TCG+** to undo.

![A sample 10–0 Swiss run and a Round of 32 loss](docs/top-cut.png)

My Stats compares Swiss and Top Cut at confirmed events. The breakdown appears only in My Stats. If you have none, try **Preview a sample Top Cut season**. You can change scores, try drops and see the story update. **Reset sample** restores the examples. Your own results stay separate.

![Sample comparison of Swiss and Top Cut records and win rates](docs/stages.png)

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
