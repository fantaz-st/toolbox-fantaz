export function createIco(images) {
  if (images.length < 1 || images.length > 256) {
    throw new RangeError("An ICO file must contain between 1 and 256 images.");
  }

  const preparedImages = images.map(({ size, data }) => {
    if (!Number.isInteger(size) || size < 1 || size > 256) {
      throw new RangeError(
        "ICO image dimensions must be between 1 and 256 pixels.",
      );
    }
    if (!(data instanceof Uint8Array) || data.length === 0) {
      throw new TypeError("ICO images must contain PNG data.");
    }
    return { size, data };
  });
  //hehe

  const headerSize = 6 + preparedImages.length * 16;
  const totalSize =
    headerSize +
    preparedImages.reduce((sum, image) => sum + image.data.length, 0);
  const result = new Uint8Array(totalSize);
  const view = new DataView(result.buffer);

  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, preparedImages.length, true);

  let dataOffset = headerSize;
  preparedImages.forEach(({ size, data }, index) => {
    const entryOffset = 6 + index * 16;
    view.setUint8(entryOffset, size === 256 ? 0 : size);
    view.setUint8(entryOffset + 1, size === 256 ? 0 : size);
    view.setUint8(entryOffset + 2, 0);
    view.setUint8(entryOffset + 3, 0);
    view.setUint16(entryOffset + 4, 1, true);
    view.setUint16(entryOffset + 6, 32, true);
    view.setUint32(entryOffset + 8, data.length, true);
    view.setUint32(entryOffset + 12, dataOffset, true);
    result.set(data, dataOffset);
    dataOffset += data.length;
  });

  return result;
}
