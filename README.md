# Bill Generator

A desktop app for making **PDF receipts** for online orders. Fill in the order, see the receipt update live, and save it as a PDF. Every bill is kept on your computer, so you can search it and print it again later.

I built it for my perfume business, so the app's interface and receipts are in Turkish.

## Features

- **Order form:** order number (generated automatically and kept unique), date, payment and order status, seller, buyer name, phone and address, products and shipping cost
- **Live preview:** the receipt is built from a Markdown template and updates as you type
- **PDF export:** saves a print-ready receipt named after the order number
- **Bill history:** every bill is saved locally; search by customer, order number or seller, filter by payment and order status, page through results, and delete old records
- **Product catalog:** save your products with default prices to fill orders faster
- **Custom template:** edit `static/makbuz_template.md` to change the receipt layout

## Built with

- **Electron:** desktop app (main process, preload script and renderer)
- **marked:** turns the Markdown template into HTML
- Plain HTML, CSS and JavaScript for the interface, with a separate print stylesheet for the PDF

Bills and the product catalog are saved as JSON files in a `records` folder: inside the project while developing (it's in `.gitignore`), and next to the app (or in its user data folder) once it's built.

## Run it

```bash
npm install
npm start
```

Build an installer:

```bash
npm run dist
```
