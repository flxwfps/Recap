# Recap privacy policy

Recap is a desktop extension for Chrome and Firefox that builds a yearly recap of your own Bandai TCG+ tournament history. Recap is not affiliated with Bandai.

## The short version

Community sharing is optional. You can use Recap without uploading anything. If you explicitly share, Laugh Tale receives your self-reported TCG+ membership number, current display name, 2026 event IDs, dates, types, records, placements, playoff records, manual import and editing flags. The Recap developer can view individual data in Cloudflare D1 to prepare aggregate statistics. No public individual rankings are authorized. Events can identify you even without a name. Each upload replaces the current contribution. No automatic uploads occur.

A private management key and membership number stay in your browser. The service stores a hash of the key and consent version and time. Delete shared data from Share 2026 stats before uninstalling. Uninstalling does not remove server data. Active records remain until deletion. Backups may persist under Cloudflare retention settings. Cloudflare processes network metadata to operate and protect the service.

## What Recap reads

- Recap reads your membership number from the Membership No. shown on the TCG+ Others page when the nickname matches your signed-in account and keeps it in session memory. Opening sharing can open a background TCG+ profile tab to read the displayed number and match the nickname to your saved results. Recap also checks your own event history if needed. Only share if the displayed account is yours. The name and number stay in local extension storage with the management key until you delete the submission or clear storage.

- **Your TCG+ sign-in token and display name.** The TCG+ website stores these in its own local storage after you sign in. Recap's content script reads them on www.bandai-tcg-plus.com so the extension can ask TCG+ for your history on your behalf.
- **Your TCG+ event list and match history.** Recap requests these from api.bandai-tcg-plus.com, the same server the TCG+ website uses, with your token.

## What Recap keeps, and where

- **Token and display name**: in `storage.session`, which lives in memory and is cleared when you close the browser. The token is never written to disk by Recap, never logged, and never sent anywhere except api.bandai-tcg-plus.com.
- **Your recap**: in `storage.local` on your computer. For each counted event: its id, date, name, type, city, region, country, organizer, your final rank, and one letter per round (win, loss, draw or bye). Also your display name and when you last synced. When a new year starts, the previous year's recap is kept alongside it, unchanged.
- **Drop and attendance adjustments** are stored separately in `storage.local` by display name, year and event ID. Recap saves whether you attended and the last round you selected until you remove the drop or clear extension data. Sharing includes adjusted totals and edit flags.
- **Manual imports.** Recap extracts the event ID from a pasted TCG+ link. It temporarily stores a preview of your results in session storage. Confirmed imports become part of your local recap. Switching accounts can leave the previous player's recap saved locally.
- **Top Cut and review.** Your last Swiss round, playoff scores and optional placement stay in local extension storage. Recap remembers the last reviewed sync locally. Sample edits use separate tab session storage.
- **Not kept**: opponent names, opponent membership numbers, your password, or your pasted event link. Opponent details in TCG+ responses are discarded as soon as each response is read.

## What Recap sends

- **TCG+**: Recap sends requests to api.bandai-tcg-plus.com to read your own event list and match history.

- **Cloudflare** receives the optional submission at recap.laughtale.ca. Bandai credentials and opponents are never included.

If you choose a card background, Recap processes the image locally in memory. It does not upload it or save it in extension storage. The visible portion is included in copied and downloaded cards.

You can download a CSV or PNG, or copy a card to the clipboard. These copies may contain your display name or results. Check them before sharing. Uninstalling Recap does not erase exported files or clipboard copies.

## Permissions

- Optional access to recap.laughtale.ca lets Chrome send or delete a contribution when you ask.

- `storage`: to keep your recap and your session as described above.
- A content script on `www.bandai-tcg-plus.com`: to read the sign-in token and display name the TCG+ site already stores.
- Access to `api.bandai-tcg-plus.com`: to read your event list and match history.

## Removing your data

Remove Recap in Chrome at `chrome://extensions` or use **Remove** in Firefox at `about:debugging#/runtime/this-firefox`. Temporary Firefox installs can leave data behind. For a clean test, use a separate browser profile and delete that test profile when finished. Signing out of TCG+ does not clear saved results. Use a separate browser profile for each player. Closing the browser clears the stored session token.

## Contact

Use the project’s GitHub Issues page for general questions. Issues are public. Never include sign-in details, personal results, or unredacted screenshots.
