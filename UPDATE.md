# Update Recap to 1.2.1

If the popup says **Recap 1.2** or earlier, follow these steps to get the latest fixes. The new popup says **Recap 1.2.1**.

> [!IMPORTANT]
> Keep Recap installed. Use the same browser profile and folder as before. Clicking **Remove** or installing a second copy can leave you without your saved edits.

## 1. Download the update

**[Download Recap for Chrome or Firefox](https://github.com/flxwfps/Recap/archive/refs/heads/main.zip)**

Open **Downloads**. On Windows, right-click the new ZIP and choose **Extract All**. On Mac, double-click the ZIP. If asked where to extract it, choose an empty folder.

## 2. Replace the old files

Open the new folder until you see **manifest.json**, **src** and **icons** together. Keep that window open.

### Find your folder

Open the folder you used when you first installed Recap in a second window. It might be named **Recap-1.0.0**.

- **Chrome** — Paste `chrome://extensions` into the address bar. Turn on **Developer mode**, find **Recap**, click **Details** and look for **Loaded from**.
- **Firefox** — Paste `about:debugging#/runtime/this-firefox` into the address bar. Find **Recap** and look for the location of the temporary extension. If it is no longer listed, use the folder where you last selected **manifest.json**.

**Firefox only** — In the new download, copy `firefox/manifest.json` over the top-level `manifest.json` beside `src` and `icons`. Keep Chrome and Firefox in separate folders. Chrome uses the top-level file as downloaded.

In the **new** folder, select everything and copy it. Paste it into the **old** folder where you see the old **manifest.json**. Choose **Replace** for matching files and **Merge** for folders if asked.

**Quick check** — You should see **CHANGELOG.md** beside **manifest.json** in the old folder. If you see a new folder called **Recap-main** inside the old folder, open it and copy its contents up one level.

## 3. Reload Recap

### Chrome

Open `chrome://extensions`, turn on **Developer mode** and click the circular arrow on the **Recap** tile. You do not need **Load unpacked** again.

### Firefox

Open `about:debugging#/runtime/this-firefox` and click **Reload** beside Recap. If Recap is missing after a restart, click **Load Temporary Add-on** and select **manifest.json** from the folder you just updated.

## Check the update

Close any old Recap tabs, refresh [Bandai TCG+](https://www.bandai-tcg-plus.com/) and open Recap from your browser toolbar. Look for **Recap 1.2.1** at the bottom. If the old version still appears, check that you copied the files into the folder your browser uses, then reload again.

[First time installing?](README.md#install-recap) · [See what changed](CHANGELOG.md)
