(() => {
  const message = document.getElementById("tool-message");

  function status(text) {
    if (message) message.textContent = text;
  }

  function loadLibrary(url) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = url;
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  function selectFiles(accept, multiple = false) {
    return new Promise(resolve => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = accept;
      input.multiple = multiple;
      input.onchange = () => resolve([...input.files]);
      input.click();
    });
  }

  async function readFile(file) {
    return new Uint8Array(await file.arrayBuffer());
  }

  function saveFile(data, filename, type = "application/pdf") {
    const url = URL.createObjectURL(
      new Blob([data], { type })
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function runTool(tool) {
    try {
      status("Please wait. Processing your file...");

      await loadLibrary(
        "https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js"
      );

      const { PDFDocument, degrees, StandardFonts, rgb } = PDFLib;

      if (tool === "images") {
        const files = await selectFiles(
          "image/jpeg,image/png",
          true
        );

        if (!files.length) return;

        const pdf = await PDFDocument.create();

        for (const file of files) {
          const data = await readFile(file);
          const image = file.type === "image/png"
            ? await pdf.embedPng(data)
            : await pdf.embedJpg(data);

          const page = pdf.addPage([
            image.width,
            image.height
          ]);

          page.drawImage(image, {
            x: 0,
            y: 0,
            width: image.width,
            height: image.height
          });
        }

        saveFile(await pdf.save(), "PDFNova-images.pdf");
        status("Images converted to PDF!");
        return;
      }

      const files = await selectFiles(
        "application/pdf",
        tool === "merge"
      );

      if (!files.length) return;

      if (tool === "merge") {
        if (files.length < 2) {
          status("Please select at least two PDF files.");
          return;
        }

        const merged = await PDFDocument.create();

        for (const file of files) {
          const source = await PDFDocument.load(
            await readFile(file)
          );

          const pages = await merged.copyPages(
            source,
            source.getPageIndices()
          );

          pages.forEach(page => merged.addPage(page));
        }

        saveFile(
          await merged.save(),
          "PDFNova-merged.pdf"
        );

        status("PDF files merged successfully!");
        return;
      }

      const pdf = await PDFDocument.load(
        await readFile(files[0])
      );

      if (tool === "rotate") {
        pdf.getPages().forEach(page => {
          page.setRotation(
            degrees((page.getRotation().angle + 90) % 360)
          );
        });

        saveFile(await pdf.save(), "PDFNova-rotated.pdf");
      }

      else if (tool === "split") {
        const input = prompt(
          "Enter page numbers, e.g. 1-3,5"
        );

        if (!input) return;

        const selected = new Set();

        input.split(",").forEach(part => {
          const numbers = part.trim().split("-").map(Number);

          if (numbers.length === 1 && Number.isInteger(numbers[0])) {
            selected.add(numbers[0] - 1);
          }

          if (numbers.length === 2) {
            for (let n = numbers[0]; n <= numbers[1]; n++) {
              selected.add(n - 1);
            }
          }
        });

        const indexes = [...selected]
          .filter(n => n >= 0 && n < pdf.getPageCount())
          .sort((a, b) => a - b);

        if (!indexes.length) {
          status("Invalid page numbers.");
          return;
        }

        const output = await PDFDocument.create();
        const pages = await output.copyPages(pdf, indexes);

        pages.forEach(page => output.addPage(page));

        saveFile(await output.save(), "PDFNova-split.pdf");
      }

      else if (
        tool === "watermark" ||
        tool === "page-numbers"
      ) {
        const font = await pdf.embedFont(
          StandardFonts.Helvetica
        );

        const watermark = tool === "watermark"
          ? prompt("Enter watermark text:", "PDFNova")
          : "";

        pdf.getPages().forEach((page, index) => {
          const { width, height } = page.getSize();

          if (tool === "watermark" && watermark) {
            page.drawText(watermark, {
              x: width * 0.18,
              y: height * 0.48,
              size: 34,
              font,
              color: rgb(0.6, 0.6, 0.6),
              opacity: 0.3,
              rotate: degrees(35)
            });
          }

          if (tool === "page-numbers") {
            page.drawText(String(index + 1), {
              x: width / 2,
              y: 22,
              size: 10,
              font,
              color: rgb(0.2, 0.2, 0.2)
            });
          }
        });

        const name = tool === "watermark"
          ? "PDFNova-watermarked.pdf"
          : "PDFNova-numbered.pdf";

        saveFile(await pdf.save(), name);
      }

      else if (tool === "pdf-images") {
        await loadLibrary(
          "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"
        );

        const pdfjs = window.pdfjsLib;

        if (!pdfjs) {
          throw new Error("PDF image library unavailable");
        }

        pdfjs.GlobalWorkerOptions.workerSrc =
          "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

        const document = await pdfjs.getDocument({
          data: await readFile(files[0])
        }).promise;

        for (let n = 1; n <= document.numPages; n++) {
          const page = await document.getPage(n);
          const viewport = page.getViewport({ scale: 1.5 });

          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;

          await page.render({
            canvasContext: canvas.getContext("2d"),
            viewport
          }).promise;

          const blob = await new Promise(resolve =>
            canvas.toBlob(resolve, "image/png")
          );

          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");

          link.href = url;
          link.download = `PDFNova-page-${n}.png`;
          link.click();

          setTimeout(() => URL.revokeObjectURL(url), 2000);
        }
      }

      status("Your file is ready!");

    } catch (error) {
      console.error(error);
      status("Something went wrong. Please try again.");
    }
  }

  document.querySelectorAll("[data-tool]").forEach(button => {
    button.addEventListener("click", () => {
      runTool(button.dataset.tool);
    });
  });

  const year = document.getElementById("year");

  if (year) {
    year.textContent = new Date().getFullYear();
  }
})();
