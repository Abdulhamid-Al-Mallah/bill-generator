const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const { marked } = require('marked');

let mainWindow;

// Smart helper to get records folder (tries PORTABLE_EXECUTABLE_DIR, falls back to AppData)
function getRecordsDir() {
  if (!app.isPackaged) {
    return path.join(__dirname, 'records');
  }
  
  // process.env.PORTABLE_EXECUTABLE_DIR points to the actual folder containing the launcher .exe
  const baseDir = process.env.PORTABLE_EXECUTABLE_DIR || app.getPath('userData');
  const recordsPath = path.join(baseDir, 'records');
  
  try {
    if (!fs.existsSync(recordsPath)) {
      fs.mkdirSync(recordsPath, { recursive: true });
    }
    const testFile = path.join(recordsPath, '.write-test');
    fs.writeFileSync(testFile, 'test');
    fs.unlinkSync(testFile);
    return recordsPath;
  } catch (e) {
    console.error('Failed to write to portable directory, falling back to AppData:', e);
    const fallbackPath = path.join(app.getPath('userData'), 'records');
    if (!fs.existsSync(fallbackPath)) {
      fs.mkdirSync(fallbackPath, { recursive: true });
    }
    return fallbackPath;
  }
}

// Migrate any old YYYY_MM logs into bills.json
function migrateExistingMonthlyRecords() {
  try {
    const recordsDir = getRecordsDir();
    if (!fs.existsSync(recordsDir)) return;

    const files = fs.readdirSync(recordsDir);
    // Find files matching bills_YYYY-MM.json or bills_YYYY_MM.json
    const monthlyFiles = files.filter(f => f.startsWith('bills_') && f.endsWith('.json') && f !== 'bills.json');
    if (monthlyFiles.length === 0) return;

    const targetPath = path.join(recordsDir, 'bills.json');
    let allBills = [];

    if (fs.existsSync(targetPath)) {
      try {
        const content = fs.readFileSync(targetPath, 'utf-8');
        allBills = JSON.parse(content);
        if (!Array.isArray(allBills)) allBills = [];
      } catch (e) {
        allBills = [];
      }
    }

    for (const file of monthlyFiles) {
      try {
        const filePath = path.join(recordsDir, file);
        const fileContent = fs.readFileSync(filePath, 'utf-8');
        const monthlyBills = JSON.parse(fileContent);
        if (Array.isArray(monthlyBills)) {
          monthlyBills.forEach(newBill => {
            const exists = allBills.some(b => b.siparisNo === newBill.siparisNo);
            if (!exists) {
              allBills.push(newBill);
            }
          });
        }
        // Rename the old file to backup format so we don't process it again
        fs.renameSync(filePath, path.join(recordsDir, `backup_${file}`));
      } catch (e) {
        console.error(`Migration error for file ${file}:`, e);
      }
    }

    fs.writeFileSync(targetPath, JSON.stringify(allBills, null, 2), 'utf-8');
    console.log('Successfully migrated monthly records to bills.json');
  } catch (error) {
    console.error('Migration failed:', error);
  }
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 850,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    title: 'Bill Generator & Editor',
    autoHideMenuBar: true
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));
}

app.whenReady().then(() => {
  migrateExistingMonthlyRecords();
  
  // Set default application menu to enable editing shortcut bindings (Copy/Paste/Cut/Undo/Redo) in packaged exe
  const template = [
    {
      label: 'Düzenle',
      submenu: [
        { label: 'Geri Al', role: 'undo' },
        { label: 'Yinele', role: 'redo' },
        { type: 'separator' },
        { label: 'Kes', role: 'cut' },
        { label: 'Kopyala', role: 'copy' },
        { label: 'Yapıştır', role: 'paste' },
        { label: 'Tümünü Seç', role: 'selectAll' }
      ]
    },
    {
      label: 'Görünüm',
      submenu: [
        { label: 'Yeniden Yükle', role: 'reload' },
        { label: 'Zorla Yeniden Yükle', role: 'forceReload' },
        { label: 'Geliştirici Araçları', role: 'toggleDevTools' },
        { type: 'separator' },
        { label: 'Yakınlaştır', role: 'zoomIn' },
        { label: 'Uzaklaştır', role: 'zoomOut' },
        { label: 'Sıfırla', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'Tam Ekran', role: 'togglefullscreen' }
      ]
    }
  ];
  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// IPC Handler: Load template
ipcMain.handle('read-template', async () => {
  try {
    const templatePath = path.join(__dirname, 'static', 'makbuz_template.md');
    if (fs.existsSync(templatePath)) {
      return fs.readFileSync(templatePath, 'utf-8');
    } else {
      const originalPath = path.join(__dirname, 'static', 'makbuz.md');
      return fs.readFileSync(originalPath, 'utf-8');
    }
  } catch (error) {
    console.error('Error reading template:', error);
    throw error;
  }
});

// IPC Handler: Parse Markdown to HTML
ipcMain.handle('parse-markdown', async (event, md) => {
  try {
    return marked.parse(md);
  } catch (error) {
    console.error('Error parsing markdown:', error);
    throw error;
  }
});

// IPC Handler: Save Bill Record (All in one bills.json file)
ipcMain.handle('save-bill-record', async (event, billData) => {
  try {
    const recordsDir = getRecordsDir();
    if (!fs.existsSync(recordsDir)) {
      fs.mkdirSync(recordsDir, { recursive: true });
    }

    const filePath = path.join(recordsDir, 'bills.json');

    let records = [];
    if (fs.existsSync(filePath)) {
      const fileContent = fs.readFileSync(filePath, 'utf-8');
      try {
        records = JSON.parse(fileContent);
        if (!Array.isArray(records)) {
          records = [];
        }
      } catch (e) {
        records = [];
      }
    }

    // Upsert the record (check by siparisNo)
    const existingIndex = records.findIndex(r => r.siparisNo === billData.siparisNo);
    if (existingIndex > -1) {
      records[existingIndex] = billData;
    } else {
      records.push(billData);
    }

    fs.writeFileSync(filePath, JSON.stringify(records, null, 2), 'utf-8');
    return { success: true, path: filePath };
  } catch (error) {
    console.error('Error saving bill record:', error);
    return { success: false, error: error.message };
  }
});

// IPC Handler: Get All Bills
ipcMain.handle('get-all-bills', async () => {
  try {
    const recordsDir = getRecordsDir();
    const filePath = path.join(recordsDir, 'bills.json');
    if (fs.existsSync(filePath)) {
      const fileContent = fs.readFileSync(filePath, 'utf-8');
      const records = JSON.parse(fileContent);
      if (Array.isArray(records)) {
        return records;
      }
    }
    return [];
  } catch (error) {
    console.error('Error getting all bills:', error);
    return [];
  }
});

// IPC Handler: Delete Bill Record
ipcMain.handle('delete-bill-record', async (event, siparisNo) => {
  try {
    const recordsDir = getRecordsDir();
    const filePath = path.join(recordsDir, 'bills.json');
    if (fs.existsSync(filePath)) {
      const fileContent = fs.readFileSync(filePath, 'utf-8');
      let records = JSON.parse(fileContent);
      if (Array.isArray(records)) {
        const initialLength = records.length;
        records = records.filter(r => r.siparisNo !== siparisNo);
        if (records.length < initialLength) {
          fs.writeFileSync(filePath, JSON.stringify(records, null, 2), 'utf-8');
          return { success: true };
        }
      }
    }
    return { success: false, error: 'Bill record not found' };
  } catch (error) {
    console.error('Error deleting bill record:', error);
    return { success: false, error: error.message };
  }
});

// IPC Handler: Generate a unique, non-conflicting order ID
ipcMain.handle('generate-unique-id', async () => {
  try {
    const recordsDir = getRecordsDir();
    const existingIds = new Set();
    const filePath = path.join(recordsDir, 'bills.json');

    if (fs.existsSync(filePath)) {
      try {
        const content = fs.readFileSync(filePath, 'utf-8');
        const records = JSON.parse(content);
        if (Array.isArray(records)) {
          records.forEach(r => {
            if (r.siparisNo) {
              existingIds.add(r.siparisNo.toString());
            }
          });
        }
      } catch (e) {
        console.error('Error reading bills.json for unique ID check:', e);
      }
    }

    let id;
    do {
      id = Math.floor(100000000 + Math.random() * 900000000).toString();
    } while (existingIds.has(id));

    return id;
  } catch (error) {
    console.error('Error generating unique ID:', error);
    return Math.floor(100000000 + Math.random() * 900000000).toString();
  }
});

// IPC Handler: Generate and Save PDF
ipcMain.handle('generate-pdf', async (event, { bodyHtml, defaultName }) => {
  try {
    const { filePath, canceled } = await dialog.showSaveDialog(mainWindow, {
      title: 'Save Bill PDF',
      defaultPath: defaultName || 'makbuz.pdf',
      filters: [{ name: 'PDF Files', extensions: ['pdf'] }]
    });

    if (canceled || !filePath) {
      return { success: false, reason: 'canceled' };
    }

    // Read print styles
    const cssPath = path.join(__dirname, 'src', 'print.css');
    const cssContent = fs.existsSync(cssPath) ? fs.readFileSync(cssPath, 'utf-8') : '';

    // Wrap body html with full HTML boilerplate and print styles
    const fullHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>${cssContent}</style>
      </head>
      <body>
        ${bodyHtml}
      </body>
      </html>
    `;

    // Create a hidden printing window
    const printWindow = new BrowserWindow({
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      }
    });

    // Load HTML content
    await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(fullHtml)}`);

    // PDF Print settings (A4 size, print backgrounds)
    const pdfOptions = {
      margins: {
        marginType: 'none' // None is better when print.css already handles margins
      },
      pageSize: 'A4',
      printBackground: true,
      landscape: false
    };

    const pdfBuffer = await printWindow.webContents.printToPDF(pdfOptions);
    fs.writeFileSync(filePath, pdfBuffer);
    
    printWindow.close();
    return { success: true, path: filePath };

  } catch (error) {
    console.error('Failed to generate PDF:', error);
    return { success: false, reason: error.message };
  }
});

// IPC Handler: Get Catalog Products
ipcMain.handle('get-catalog-products', async () => {
  try {
    const recordsDir = getRecordsDir();
    const filePath = path.join(recordsDir, 'products.json');
    if (fs.existsSync(filePath)) {
      const fileContent = fs.readFileSync(filePath, 'utf-8');
      const products = JSON.parse(fileContent);
      if (Array.isArray(products)) {
        return products;
      }
    }
    return [];
  } catch (error) {
    console.error('Error getting catalog products:', error);
    return [];
  }
});

// IPC Handler: Save Catalog Products
ipcMain.handle('save-catalog-products', async (event, productsList) => {
  try {
    const recordsDir = getRecordsDir();
    if (!fs.existsSync(recordsDir)) {
      fs.mkdirSync(recordsDir, { recursive: true });
    }
    const filePath = path.join(recordsDir, 'products.json');
    fs.writeFileSync(filePath, JSON.stringify(productsList, null, 2), 'utf-8');
    return { success: true };
  } catch (error) {
    console.error('Error saving catalog products:', error);
    return { success: false, error: error.message };
  }
});
