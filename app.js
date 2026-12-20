
"use strict";

/* PDFNova - PDF Toolkit */

const { PDFDocument, degrees, rgb, StandardFonts } = PDFLib;

const message = document.getElementById("tool-message");
const toolsGrid = document.querySelector(".tools-grid");

if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

const toolNames = {
  merge: "Merge PDF",
  split: "Split PDF",
  rotate: "Rotate PDF",
  images: "JPG / PNG to PDF",
  "pdf-images": "PDF to JPG",
  watermark: "Add Watermark",
  "page-numbers": "Page Numbers",
  compress: "Compress PDF",
  organize: "Organize PDF",
  sign: "Sign PDF",
  protect: "Protect PDF"
};

// Add four new tools to the homepage
const newTools = [
  {
    id: "compress",
    icon: "↓",
    color: "green",
    name: "Compress PDF",
    description: "Reduce PDF file size for easier sharing."
  },
  {
    id: "organize",
    icon: "☷",
    color: "purple",
    name: "Organize PDF",
    description: "Reorder, remove and extract PDF pages."
  },
  {
    id: "sign",
    icon: "✍",
    color: "blue",
    name: "Sign PDF",
    description: "Add your typed signature to PDF pages."
  },
  {
    id: "protect",
    icon: "🔒",
    color: "orange",
    name: "Protect PDF",
    description: "Password protection for PDF documents."
  }
];

newTools.forEach(tool => {
  if (!document.querySelector(`[data-tool="${tool.id}"]`)) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "tool-card";
    card.dataset.tool = tool.id;
    card.innerHTML = `
      <span class="tool-icon ${tool.color}">${tool.icon}</span>
      <span class="tool-name">${tool.name}</span>
      <span class="tool-description">${tool.description}</span>
      <span class="tool-link">Use tool →</span>
    `;
    toolsGrid?.appendChild(card);
  }
});

// Add tool workspace
const workspace = document.createElement("section");
workspace.id = "pdf-workspace";
workspace.style.cssText = `
  display:none; max-width:850px; margin:35px auto;
  padding:24px; background:#f8fafc; border:1px solid #e2e8f0;
  border-radius:16px;
`;
workspace.innerHTML = `
  <h2 id="workspace-title" style="margin-bottom:15px;color:#172554"></h2>
  <p id="workspace-help" style="margin-bottom:15px;color:#64748b"></p>
  <div id="workspace-fields"></div>
  <div style="margin-top:18px;display:flex;gap:10px;flex-wrap:wrap">
    <button id="process-pdf" class="primary-button" type="button">
      Process PDF
    </button>
    <button id="close-pdf" type="button"
      style="padding:12px 20px;border:1px solid #cbd5e1;border-radius:9px;background:white;cursor:pointer">
      Close
    </button>
  </div>
  <p id="workspace-status" role="status" aria-live="polite"
    style="margin-top:15px;color:#2563eb"></p>
`;
document.querySelector("main")?.appendChild(workspace);

const title = document.getElementById("workspace-title");
const help = document.getElementById("workspace-help");
const fields = document.getElementById("workspace-fields");
const status = document.getElementById("workspace-status");

let currentTool = "";
let selectedFiles = [];

function showStatus(text) {
  status.textContent = text;
  if (message) message.textContent = text;
}

function addField(label, element) {
  const wrapper = document.createElement("div");
  wrapper.style.cssText = "margin:14px 0";
  const caption = document.createElement("label");
  caption.textContent = label;
  caption.style.cssText =
    "display:block;font-weight:700;margin-bottom:7px;color:#172554";
  wrapper.append(caption, element);
  fields.appendChild(wrapper);
}

function makeInput(type, placeholder = "") {
  const input = document.createElement("input");
  input.type = type;
  input.placeholder = placeholder;
  input.style.cssText = `
    width:100%;padding:12px;border:1px solid #cbd5e1;
    border-radius:8px;background:white;color:#172554;
  `;
  return input;
}

function makeSelect(options) {
  const select = document.createElement("select");
  select.style.cssText =
    "width:100%;padding:12px;border:1px solid #cbd5e1;border-radius:8px";
  options.forEach(option => {
    const item = document.createElement("option");
    item.value = option.value;
    item.textContent = option.label;
    select.appendChild(item);
  });
  return select;
}

function filePicker(accept, multiple = false) {
  const input = makeInput("file");
  input.accept = accept;
  input.multiple = multiple;
  addField("Select your file" + (multiple ? "s" : ""), input);
  return input;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function pdfFileName(name) {
  return name.replace(/\.pdf$/i, "");
}

async function readPDF(file) {
  return PDFDocument.load(await file.arrayBuffer());
}

async function savePDF(pdf, filename) {
  const bytes = await pdf.save();
  downloadBlob(
    new Blob([bytes], { type: "application/pdf" }),
    filename
  );
}

function showTool(tool) {
  currentTool = tool;
  selectedFiles = [];
  fields.innerHTML = "";
  status.textContent = "";
  workspace.style.display = "block";
  title.textContent = toolNames[tool] || "PDF Tool";

  const configs = {
    merge: "Choose two or more PDF files to combine into one.",
    split: "Choose a PDF and enter the page numbers or ranges to extract. Example: 1,3,5-7.",
    rotate: "Choose a PDF and select a rotation angle.",
    images: "Choose JPG or PNG images to create a PDF.",
    "pdf-images": "Choose a PDF to convert its pages into PNG images.",
    watermark: "Choose a PDF and enter the watermark text.",
    "page-numbers": "Choose a PDF and add page numbers to its pages.",
    compress: "Choose a PDF. Pages will be converted to compressed images. This may reduce text quality and remove selectable text.",
    organize: "Enter the page order you want. Example: 3,1,2. Leave out pages you want to remove.",
    sign: "Enter your signature text. It will be added to the bottom of each PDF page.",
    protect: "Password encryption is not yet available. This feature needs a dedicated PDF encryption engine."
  };

  help.textContent = configs[tool] || "";

  if (tool === "protect") {
    showStatus("Protect PDF is coming soon. Your original file will not be changed.");
    return;
  }

  if (tool === "images") {
    const input = filePicker("image/jpeg,image/png", true);
    selectedFiles = input;
  } else {
    const input = filePicker("application/pdf", tool === "merge");
    selectedFiles = input;
  }

  if (tool === "rotate") {
    const select = makeSelect([
      { value: "90", label: "Rotate 90° clockwise" },
      { value: "180", label: "Rotate 180°" },
      { value: "270", label: "Rotate 270° clockwise" }
    ]);
    addField("Rotation", select);
    workspace.dataset.rotation = "90";
    select.addEventListener("change", () => {
      workspace.dataset.rotation = select.value;
    });
  }

  if (tool === "split") {
    const input = makeInput("text", "Example: 1,3,5-7");
    addField("Pages to extract", input);
    workspace.dataset.pages = "";
    input.addEventListener("input", () => {
      workspace.dataset.pages = input.value;
    });
  }

  if (tool === "watermark") {
    const input = makeInput("text", "Your watermark");
    addField("Watermark text", input);
    workspace.dataset.text = "";
    input.addEventListener("input", () => {
      workspace.dataset.text = input.value;
    });
  }

  if (tool === "page-numbers") {
    const select = makeSelect([
      { value: "bottom-center", label: "Bottom center" },
      { value: "bottom-right", label: "Bottom right" },
      { value: "bottom-left", label: "Bottom left" }
    ]);
    addField("Position", select);
    workspace.dataset.position = select.value;
    select.addEventListener("change", () => {
      workspace.dataset.position = select.value;
    });
  }

  if (tool === "compress") {
    const select = makeSelect([
      { value: "0.85", label: "High quality" },
      { value: "0.65", label: "Balanced compression" },
      { value: "0.40", label: "Smaller file size" }
    ]);
    addField("Image quality", select);
    workspace.dataset.quality = select.value;
    select.addEventListener("change", () => {
      workspace.dataset.quality = select.value;
    });
  }

  if (tool === "organize") {
    const input = makeInput("text", "Example: 3,1,2");
    addField("New page order", input);
    workspace.dataset.pages = "";
    input.addEventListener("input", () => {
      workspace.dataset.pages = input.value;
    });
  }

  if (tool === "sign") {
    const input = makeInput("text", "Type your name");
    addField("Signature text", input);
    workspace.dataset.signature = "";
    input.addEventListener("input", () => {
      workspace.dataset.signature = input.value;
    });
  }

  workspace.scrollIntoView({ behavior: "smooth", block: "start" });
}

function parsePages(text, totalPages) {
  const pages = [];
  text.split(",").forEach(part => {
    const range = part.trim().split("-");
    if (range.length === 1) {
      const number = Number(range[0]);
      if (Number.isInteger(number) && number >= 1 && number <= totalPages) {
        pages.push(number - 1);
      }
    } else if (range.length === 2) {
      const start = Number(range[0]);
      const end = Number(range[1]);
      if (
        Number.isInteger(start) &&
        Number.isInteger(end) &&
        start >= 1 &&
        end <= totalPages &&
        start <= end
      ) {
        for (let i = start; i <= end; i++) pages.push(i - 1);
      }
    }
  });
  return [...new Set(pages)];
}

async function mergePDF() {
  if (selectedFiles.files.length < 2) {
    throw new Error("Please select at least two PDF files.");
  }
  const output = await PDFDocument.create();
  for (const file of selectedFiles.files) {
    const pdf = await readPDF(file);
    const pages = await output.copyPages(pdf, pdf.getPageIndices());
    pages.forEach(page => output.addPage(page));
  }
  await savePDF(output, "PDFNova-Merged.pdf");
}

async function splitPDF() {
  const file = selectedFiles.files[0];
  if (!file) throw new Error("Please select a PDF.");
  const pdf = await readPDF(file);
  const pages = parsePages(workspace.dataset.pages || "", pdf.getPageCount());
  if (!pages.length) throw new Error("Enter valid page numbers or ranges.");

  for (let i = 0; i < pages.length; i++) {
    const output = await PDFDocument.create();
    const copied = await output.copyPages(pdf, [pages[i]]);
    output.addPage(copied[0]);
    await savePDF(output, `PDFNova-Page-${pages[i] + 1}.pdf`);
  }
}

async function rotatePDF() {
  const file = selectedFiles.files[0];
  if (!file) throw new Error("Please select a PDF.");
  const pdf = await readPDF(file);
  const angle = Number(workspace.dataset.rotation || 90);
  pdf.getPages().forEach(page => {
    page.setRotation(degrees((page.getRotation().angle + angle) % 360));
  });
  await savePDF(pdf, "PDFNova-Rotated.pdf");
}

async function imagesToPDF() {
  if (!selectedFiles.files.length) throw new Error("Select one or more images.");
  const output = await PDFDocument.create();

  for (const file of selectedFiles.files) {
    const bytes = await file.arrayBuffer();
    let image;
    if (file.type === "image/png") image = await output.embedPng(bytes);
    else if (file.type === "image/jpeg") image = await output.embedJpg(bytes);
    else continue;

    const page = output.addPage([image.width, image.height]);
    page.drawImage(image, {
      x: 0, y: 0, width: image.width, height: image.height
    });
  }
  if (!output.getPageCount()) throw new Error("No supported images found.");
  await savePDF(output, "PDFNova-Images.pdf");
}

async function pdfToImages() {
  const file = selectedFiles.files[0];
  if (!file) throw new Error("Please select a PDF.");
  if (!window.pdfjsLib) throw new Error("PDF image library did not load.");

  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data }).promise;

  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number);
    const viewport = page.getViewport({ scale: 1.5 });
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    canvas.width = viewport.width;
    canvas.height = viewport.height;

    await page.render({ canvasContext: context, viewport }).promise;

    const blob = await new Promise(resolve =>
      canvas.toBlob(resolve, "image/png")
    );
    if (!blob) throw new Error("Could not create page image.");

    downloadBlob(blob, `PDFNova-Page-${number}.png`);
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function addWatermark() {
  const file = selectedFiles.files[0];
  const text = (workspace.dataset.text || "").trim();
  if (!file) throw new Error("Please select a PDF.");
  if (!text) throw new Error("Enter watermark text.");

  const pdf = await readPDF(file);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pdf.getPages().forEach(page => {
    const size = Math.min(page.getWidth(), page.getHeight()) / 12;
    page.drawText(text, {
      x: page.getWidth() * 0.12,
      y: page.getHeight() * 0.5,
      size,
      font,
      color: rgb(0.65, 0.65, 0.65),
      opacity: 0.35,
      rotate: degrees(35)
    });
  });
  await savePDF(pdf, "PDFNova-Watermarked.pdf");
}

async function addPageNumbers() {
  const file = selectedFiles.files[0];
  if (!file) throw new Error("Please select a PDF.");
  const pdf = await readPDF(file);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const position = workspace.dataset.position || "bottom-center";

  pdf.getPages().forEach((page, index) => {
    const size = 11;
    const text = String(index + 1);
    const width = font.widthOfTextAtSize(text, size);
    let x = (page.getWidth() - width) / 2;

    if (position === "bottom-right") x = page.getWidth() - width - 30;
    if (position === "bottom-left") x = 30;

    page.drawText(text, {
      x,
      y: 22,
      size,
      font,
      color: rgb(0.25, 0.25, 0.25)
    });
  });
  await savePDF(pdf, "PDFNova-Numbered.pdf");
}

async function compressPDF() {
  const file = selectedFiles.files[0];
  if (!file) throw new Error("Please select a PDF.");
  if (!window.pdfjsLib) throw new Error("PDF image library did not load.");

  const quality = Number(workspace.dataset.quality || 0.65);
  const pdfjs = await pdfjsLib.getDocument({
    data: new Uint8Array(await file.arrayBuffer())
  }).promise;

  const output = await PDFDocument.create();

  for (let i = 1; i <= pdfjs.numPages; i++) {
    showStatus(`Compressing page ${i} of ${pdfjs.numPages}...`);
    const sourcePage = await pdfjs.getPage(i);
    const viewport = sourcePage.getViewport({ scale: 1.3 });
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    canvas.width = viewport.width;
    canvas.height = viewport.height;

    await sourcePage.render({ canvasContext: ctx, viewport }).promise;

    const jpeg = await new Promise(resolve =>
      canvas.toBlob(resolve, "image/jpeg", quality)
    );
    if (!jpeg) throw new Error("Could not compress a page.");

    const image = await output.embedJpg(await jpeg.arrayBuffer());
    const original = sourcePage.getViewport({ scale: 1 });
    const page = output.addPage([original.width, original.height]);

    page.drawImage(image, {
      x: 0,
      y: 0,
      width: original.width,
      height: original.height
    });

    canvas.width = 0;
    canvas.height = 0;
  }

  await savePDF(output, "PDFNova-Compressed.pdf");
}

async function organizePDF() {
  const file = selectedFiles.files[0];
  if (!file) throw new Error("Please select a PDF.");

  const pdf = await readPDF(file);
  const total = pdf.getPageCount();
  const pages = parsePages(workspace.dataset.pages || "", total);

  if (!pages.length) {
    throw new Error("Enter the page order, for example: 3,1,2.");
  }

  const output = await PDFDocument.create();
  const copied = await output.copyPages(pdf, pages);
  copied.forEach(page => output.addPage(page));

  await savePDF(output, "PDFNova-Organized.pdf");
}

async function signPDF() {
  const file = selectedFiles.files[0];
  const signature = (workspace.dataset.signature || "").trim();

  if (!file) throw new Error("Please select a PDF.");
  if (!signature) throw new Error("Please enter your signature text.");

  const pdf = await readPDF(file);
  const font = await pdf.embedFont(StandardFonts.HelveticaOblique);

  pdf.getPages().forEach(page => {
    const size = 18;
    page.drawText(signature, {
      x: 35,
      y: 35,
      size,
      font,
      color: rgb(0.05, 0.20, 0.65)
    });
  });

  await savePDF(pdf, "PDFNova-Signed.pdf");
}

const actions = {
  merge: mergePDF,
  split: splitPDF,
  rotate: rotatePDF,
  images: imagesToPDF,
  "pdf-images": pdfToImages,
  watermark: addWatermark,
  "page-numbers": addPageNumbers,
  compress: compressPDF,
  organize: organizePDF,
  sign: signPDF
};

toolsGrid?.addEventListener("click", event => {
  const card = event.target.closest("[data-tool]");
  if (!card) return;
  showTool(card.dataset.tool);
});

document.getElementById("close-pdf").addEventListener("click", () => {
  workspace.style.display = "none";
  fields.innerHTML = "";
});

document.getElementById("process-pdf").addEventListener("click", async () => {
  const action = actions[currentTool];
  if (!action) return;

  const button = document.getElementById("process-pdf");
  button.disabled = true;
  button.style.opacity = "0.6";

  try {
    showStatus("Processing your PDF. Please wait...");
    await action();
    showStatus("Success! Your file is ready to download.");
  } catch (error) {
    console.error("PDFNova error:", error);
    showStatus(error.message || "Something went wrong. Please try again.");
  } finally {
    button.disabled = false;
    button.style.opacity = "1";
  }
});

// Footer year
const year = document.getElementById("year");
if (year) year.textContent = new Date().getFullYear();
