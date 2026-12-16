async function printHtmlOrCurrent(win, options = {}) {
  if (!win) return { success: false, message: 'No active window' };
  return new Promise((resolve) => {
    win.webContents.print(
      {
        silent: Boolean(options.silent),
        printBackground: true,
        deviceName: options.deviceName || '',
      },
      (success, failureReason) => {
        resolve({ success, failureReason });
      }
    );
  });
}

module.exports = { printHtmlOrCurrent };
