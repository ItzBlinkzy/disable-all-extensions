import { disableExtensions, enableExtensions, getIconUrl } from "./utils/functions.js";

// Type definitions.
/**
 * @typedef {object} TExtension
 * @property {string} description
 * @property {boolean} enabled
 * @property {string} homepageUrl
 * @property {string[]} hostPermissions
 * @property {object[]} icons
 * @property {number} icons.size
 * @property {string} icons.url
 * @property {string} id
 * @property {string} installType
 * @property {boolean} isApp
 * @property {boolean} mayDisable
 * @property {string} name
 * @property {boolean} offlineEnabled
 * @property {string} optionsUrl
 * @property {string[]} permissions
 * @property {string} shortName
 * @property {string} type
 * @property {string} updateUrl
 * @property {string} version
 */

/**
   *
   * @param {TExtension[]}
   * @param {number} step
   * @returns {Promise<TExtension>}
*/

async function isolationMode(extensionList, step=0) {
  if (!extensionList.length) {
    return;
  }

  console.log(`Isolation Mode running in step ${step}`)
  // Completed isolation mode
  if (extensionList.length == 1) {
    return extensionList[0];
  }

  const halfIndex = Math.floor(extensionList.length / 2);
  // Split the extensions into two halves.
  const half1 = extensionList.slice(0, halfIndex);
  const half2 = extensionList.slice(halfIndex);

  // Retreiving the bigger and smaller sizes for less steps to occur during isolation.
  const [biggerHalf, smallerHalf] = [half1, half2].sort((a, b) => b.length - a.length)
  console.log("---------------- All Extensions in this step. ---------------")
  console.log(getExtensionNames(extensionList))
  console.log("----------------- BIGGER HALF -------------------")
  console.log(getExtensionNames(biggerHalf))
  console.log("----------------- SMALLER HALF -------------------")
  console.log(getExtensionNames(smallerHalf))


  // Isolate and enable only the biggerHalf of the extension list.
  enableExtensions(biggerHalf)
  disableExtensions(smallerHalf)
  const response = await getUserFeedback(biggerHalf)
  // Disable the previously enabled extensions to prepare for the next step.
  disableExtensions(biggerHalf)
  // if response is true problematic extension is in biggerHalf
  if (response) {
    return isolationMode(biggerHalf, step+1)
  }
  else {
    return isolationMode(smallerHalf, step+1)
  }
}


/**
 * Builds a grid of tiles showing each extension's icon and name.
 * @param {TExtension[]} extensionList
 * @returns {HTMLDivElement}
*/
function createExtensionTiles(extensionList) {
  const extensionContainer = document.createElement('div');
  extensionContainer.classList.add('extension-container');

  extensionList.forEach(extension => {
    const extensionDiv = document.createElement('div');
    extensionDiv.classList.add('extension-item');
    // Long names are cut off after two lines, show the full name on hover.
    extensionDiv.title = extension.name;

    const infoDiv = document.createElement('div');
    infoDiv.classList.add('extension-info');

    const iconDiv = document.createElement('div');
    iconDiv.classList.add('extension-icon');
    const iconImg = document.createElement('img');
    iconImg.src = getIconUrl(extension);
    iconImg.alt = '';
    iconDiv.appendChild(iconImg);

    const nameP = document.createElement('p');
    nameP.classList.add('extension-name');
    nameP.textContent = extension.name;

    infoDiv.append(iconDiv, nameP);
    extensionDiv.appendChild(infoDiv);
    extensionContainer.appendChild(extensionDiv);
  });

  return extensionContainer;
}

/**
 * Returns boolean based on whether one of the extensions in are problematic for the user
 * @param {TExtension[]} firstHalf
 * @returns {boolean}
*/

async function getUserFeedback(firstHalf) {
  if (firstHalf.length === 1) {
    dialogMessage.textContent = `This extension has been enabled.\n Are you still having issues?`;
  } else {
    dialogMessage.textContent = `These extensions have been enabled.\nAre you still having issues?`;
  }

  dialogMessage.appendChild(createExtensionTiles(firstHalf));

  return new Promise((resolve) => {
    customDialog.style.display = "block";

    confirmYes.addEventListener("click", () => {
      customDialog.style.display = "none";
      resolve(true);
    });

    confirmNo.addEventListener("click", () => {
      customDialog.style.display = "none";
      resolve(false);
    });
  });
}


function getExtensionNames(extList) {
  return extList.map(ext => ext.name)
}

const isolationBtn = document.getElementById("isolation-btn")
const customDialog = document.getElementById("custom-dialog");
const dialogBox = document.getElementById("dialog-box");
const dialogMessage = document.getElementById("dialog-message");
const confirmButtons = document.getElementById("confirm-buttons")
const confirmYes = document.getElementById("confirm-yes")
const confirmNo = document.getElementById("confirm-no")
const isolationCheckbox = document.getElementById("isolation-checkbox")
const checkboxContainer = document.querySelector(".checkbox-container");

// Get all extensions excluding itself.
const getAllExtensions = async () => {
  return (await chrome.management.getAll()).filter(ext => ext.id !== chrome.runtime.id)
}

// Set extensions state to local storage in the case the window is closed
// await chrome.storage.sync.set({lastEnabledExts: enabledExts, lastDisabledExts: disabledExts})
const revertEnabledExts = []

isolationBtn.addEventListener("click", async () => {
    document.body.classList.add("is-running")
    confirmYes.textContent = "Yes"
    isolationBtn.style.display = "none"
    checkboxContainer.style.display = "none";
    confirmButtons.style.display = "flex"
    dialogBox.style.display = "block"
    confirmYes.style.display = "block"
    confirmNo.style.display = "block"

    console.log("Starting isolation Mode.")

    let result;
    if (isolationCheckbox.checked) {
      result = await isolationMode(await getAllExtensions())
    }
    else {
      const allExts = await getAllExtensions();
      const activeExtensions = allExts.filter(ext => ext.enabled);
      // Create a deep copy of the extension IDs or relevant properties
      const originalState = activeExtensions.map(ext => ({
        id: ext.id,
        name: ext.name,
        enabled: ext.enabled
      }));

      result = await isolationMode(activeExtensions);
      revertEnabledExts.push(...originalState);
    }

    console.log("Isolation Mode complete.")
    console.log("Found problematic extension", result?.name)

    customDialog.style.display = "block";
    confirmButtons.style.display = "none"

    if (result) {
      dialogMessage.textContent = "The extension possibly causing issues is:"
      dialogMessage.appendChild(createExtensionTiles([result]))
    }
    else {
      dialogMessage.textContent = "You do not have any extensions enabled, click the checkbox to include all extensions which may be disabled."
    }

    document.body.classList.remove("is-running")
    isolationBtn.style.display = "block"
    checkboxContainer.style.display = "flex";
    confirmYes.style.display = "none"
    confirmNo.style.display = "none"

    console.log("Reverting to original state. ENABLING BACK FOLLOWING EXTENSIOJNS", revertEnabledExts)

    // disable all extensions
    disableExtensions(await getAllExtensions())
    // re-enable the ones that were previously enabled before isolation mode
    enableExtensions(revertEnabledExts)

})
