import type { RoomResult } from "./types";

export type ResultCardShareAsset = {
  title: string;
  text: string;
  file?: File;
  dataUrl?: string;
};

export const buildResultShareText = (result: RoomResult, url?: string): string => {
  const winner = result.winner?.pseudo ?? "A reveler";
  return `${winner} remporte: ${result.text} ${url ?? ""}`.trim();
};

export const createResultCardAsset = async (
  result: RoomResult,
  documentRef: Document = document
): Promise<ResultCardShareAsset> => {
  const canvas = documentRef.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const context = canvas.getContext("2d");
  if (context === null) {
    throw new Error("Result card canvas context unavailable.");
  }

  drawResultCard(context, result);

  const dataUrl = canvas.toDataURL("image/png");
  const file = await dataUrlToFile(dataUrl, "resultat-aye-aye.png");

  return {
    title: "Resultat Aye-aye",
    text: result.text,
    file,
    dataUrl
  };
};

export const downloadResultCard = async (
  result: RoomResult,
  documentRef: Document = document
): Promise<void> => {
  const asset = await createResultCardAsset(result, documentRef);
  if (asset.dataUrl === undefined) {
    throw new Error("Result card data URL missing.");
  }

  const link = documentRef.createElement("a");
  link.download = "resultat-aye-aye.png";
  link.href = asset.dataUrl;
  link.click();
};

const drawResultCard = (context: CanvasRenderingContext2D, result: RoomResult): void => {
  context.fillStyle = "#fffaf1";
  context.fillRect(0, 0, 1080, 1350);

  context.fillStyle = "#1d7c76";
  context.font = "bold 52px Arial";
  context.fillText("Aye-aye", 80, 130);

  context.fillStyle = "#211f1c";
  context.font = "bold 72px Arial";
  wrapCanvasText(context, result.text, 80, 330, 880, 86);

  context.fillStyle = "#c4565a";
  context.font = "bold 96px Arial";
  context.fillText(result.winner?.pseudo ?? "A reveler", 80, 760);

  context.fillStyle = "#746f68";
  context.font = "42px Arial";
  context.fillText(`${result.votes} vote${result.votes > 1 ? "s" : ""}`, 80, 1080);
};

const wrapCanvasText = (
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): void => {
  const words = text.split(" ");
  let line = "";
  let cursorY = y;

  for (const word of words) {
    const testLine = `${line}${word} `;
    if (context.measureText(testLine).width > maxWidth && line.length > 0) {
      context.fillText(line, x, cursorY);
      line = `${word} `;
      cursorY += lineHeight;
    } else {
      line = testLine;
    }
  }

  context.fillText(line, x, cursorY);
};

const dataUrlToFile = async (dataUrl: string, fileName: string): Promise<File> => {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  return new File([blob], fileName, { type: "image/png" });
};
