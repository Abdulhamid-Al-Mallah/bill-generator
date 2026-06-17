const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  readTemplate: () => ipcRenderer.invoke('read-template'),
  generatePdf: (data) => ipcRenderer.invoke('generate-pdf', data),
  parseMarkdown: (md) => ipcRenderer.invoke('parse-markdown', md),
  saveBillRecord: (billData) => ipcRenderer.invoke('save-bill-record', billData),
  generateUniqueId: () => ipcRenderer.invoke('generate-unique-id'),
  getAllBills: () => ipcRenderer.invoke('get-all-bills'),
  deleteBillRecord: (siparisNo) => ipcRenderer.invoke('delete-bill-record', siparisNo),
  getCatalogProducts: () => ipcRenderer.invoke('get-catalog-products'),
  saveCatalogProducts: (productsList) => ipcRenderer.invoke('save-catalog-products', productsList)
});
