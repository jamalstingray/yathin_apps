(async () => {
  const r = { title: document.title, url: location.href, secure: isSecureContext, serial: 'serial' in navigator, bluetooth: 'bluetooth' in navigator, usb: 'usb' in navigator, ua: navigator.userAgent };
  try { r.serialPorts = (await navigator.serial.getPorts()).length } catch (e) { r.serialPorts = 'error ' + e.name + ': ' + e.message }
  try { r.bluetoothAvailable = await navigator.bluetooth.getAvailability() } catch (e) { r.bluetoothAvailable = 'error ' + e.name + ': ' + e.message }
  try { r.standalone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: minimal-ui)').matches } catch (e) { }
  return JSON.stringify(r);
})()
