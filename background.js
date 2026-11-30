// Prokit.tech opens as a side panel docked to the browser window, not as a popup:
// a popup closes as soon as the user clicks anywhere else, a side panel stays open
// while they read the job page and while a resume is being written.
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
});
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
