const LEVEL_L_FORMAT_BITS = 1;
const FORMAT_XOR_MASK = 0x5412;
const FORMAT_DIVISOR = 0x537;

const QR_VERSIONS = [
  { version: 1, dataCodewords: 19, eccCodewords: 7 },
  { version: 2, dataCodewords: 34, eccCodewords: 10 },
  { version: 3, dataCodewords: 55, eccCodewords: 15 },
  { version: 4, dataCodewords: 80, eccCodewords: 20 },
  { version: 5, dataCodewords: 108, eccCodewords: 26 },
];

const ALIGNMENT_POSITIONS = {
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
};

const textEncoder = new TextEncoder();

function gfMultiply(left, right) {
  let product = 0;
  let a = left;
  let b = right;

  while (b > 0) {
    if ((b & 1) !== 0) product ^= a;
    a <<= 1;
    if ((a & 0x100) !== 0) a ^= 0x11d;
    b >>= 1;
  }

  return product;
}

function createGenerator(degree) {
  const coefficients = Array(degree).fill(0);
  coefficients[degree - 1] = 1;

  let root = 1;
  for (let i = 0; i < degree; i += 1) {
    for (let j = 0; j < degree; j += 1) {
      coefficients[j] = gfMultiply(coefficients[j], root);
      if (j + 1 < degree) coefficients[j] ^= coefficients[j + 1];
    }
    root = gfMultiply(root, 2);
  }

  return coefficients;
}

function createErrorCorrection(dataCodewords, eccCodewords) {
  const generator = createGenerator(eccCodewords);
  const result = Array(eccCodewords).fill(0);

  dataCodewords.forEach(codeword => {
    const factor = codeword ^ result.shift();
    result.push(0);
    for (let i = 0; i < eccCodewords; i += 1) {
      result[i] ^= gfMultiply(generator[i], factor);
    }
  });

  return result;
}

function appendBits(bits, value, length) {
  for (let i = length - 1; i >= 0; i -= 1) {
    bits.push((value >>> i) & 1);
  }
}

function createDataCodewords(bytes, dataCodewordCount) {
  const bits = [];

  appendBits(bits, 0b0100, 4);
  appendBits(bits, bytes.length, 8);
  bytes.forEach(byte => appendBits(bits, byte, 8));

  const capacityBits = dataCodewordCount * 8;
  appendBits(bits, 0, Math.min(4, capacityBits - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    codewords.push(bits.slice(i, i + 8).reduce((value, bit) => (value << 1) | bit, 0));
  }

  for (let pad = 0xec; codewords.length < dataCodewordCount; pad ^= 0xec ^ 0x11) {
    codewords.push(pad);
  }

  return codewords;
}

function createMatrix(size) {
  return {
    modules: Array.from({ length: size }, () => Array(size).fill(false)),
    reserved: Array.from({ length: size }, () => Array(size).fill(false)),
  };
}

function setFunctionModule(matrix, row, col, dark) {
  if (row < 0 || col < 0 || row >= matrix.modules.length || col >= matrix.modules.length) return;
  matrix.modules[row][col] = dark;
  matrix.reserved[row][col] = true;
}

function drawFinder(matrix, startRow, startCol) {
  for (let row = -1; row <= 7; row += 1) {
    for (let col = -1; col <= 7; col += 1) {
      const targetRow = startRow + row;
      const targetCol = startCol + col;
      const inPattern = row >= 0 && row <= 6 && col >= 0 && col <= 6;
      const edge = row === 0 || row === 6 || col === 0 || col === 6;
      const center = row >= 2 && row <= 4 && col >= 2 && col <= 4;
      setFunctionModule(matrix, targetRow, targetCol, inPattern && (edge || center));
    }
  }
}

function drawAlignment(matrix, centerRow, centerCol) {
  for (let row = -2; row <= 2; row += 1) {
    for (let col = -2; col <= 2; col += 1) {
      const distance = Math.max(Math.abs(row), Math.abs(col));
      setFunctionModule(matrix, centerRow + row, centerCol + col, distance !== 1);
    }
  }
}

function reserveFormatAreas(matrix) {
  const size = matrix.modules.length;

  for (let i = 0; i <= 5; i += 1) setFunctionModule(matrix, i, 8, false);
  setFunctionModule(matrix, 7, 8, false);
  setFunctionModule(matrix, 8, 8, false);
  setFunctionModule(matrix, 8, 7, false);
  for (let i = 9; i < 15; i += 1) setFunctionModule(matrix, 8, 14 - i, false);

  for (let i = 0; i < 8; i += 1) setFunctionModule(matrix, 8, size - 1 - i, false);
  for (let i = 8; i < 15; i += 1) setFunctionModule(matrix, size - 15 + i, 8, false);
}

function drawFunctionPatterns(matrix, version) {
  const size = matrix.modules.length;

  drawFinder(matrix, 0, 0);
  drawFinder(matrix, 0, size - 7);
  drawFinder(matrix, size - 7, 0);

  for (let i = 8; i < size - 8; i += 1) {
    const dark = i % 2 === 0;
    setFunctionModule(matrix, 6, i, dark);
    setFunctionModule(matrix, i, 6, dark);
  }

  const positions = ALIGNMENT_POSITIONS[version] ?? [];
  positions.forEach(row => {
    positions.forEach(col => {
      if (!matrix.reserved[row][col]) drawAlignment(matrix, row, col);
    });
  });

  reserveFormatAreas(matrix);
  setFunctionModule(matrix, size - 8, 8, true);
}

function maskBit(mask, row, col) {
  switch (mask) {
    case 0: return (row + col) % 2 === 0;
    case 1: return row % 2 === 0;
    case 2: return col % 3 === 0;
    case 3: return (row + col) % 3 === 0;
    case 4: return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
    case 5: return ((row * col) % 2) + ((row * col) % 3) === 0;
    case 6: return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
    case 7: return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
    default: return false;
  }
}

function drawData(matrix, codewords, mask) {
  const size = matrix.modules.length;
  const bits = codewords.flatMap(codeword => {
    const codewordBits = [];
    appendBits(codewordBits, codeword, 8);
    return codewordBits;
  });
  let bitIndex = 0;
  let upward = true;

  for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol -= 1;

    for (let vertical = 0; vertical < size; vertical += 1) {
      const row = upward ? size - 1 - vertical : vertical;
      for (let offset = 0; offset < 2; offset += 1) {
        const col = rightCol - offset;
        if (matrix.reserved[row][col]) continue;
        const bit = bitIndex < bits.length ? bits[bitIndex] === 1 : false;
        matrix.modules[row][col] = bit !== maskBit(mask, row, col);
        bitIndex += 1;
      }
    }

    upward = !upward;
  }
}

function createFormatBits(mask) {
  const data = (LEVEL_L_FORMAT_BITS << 3) | mask;
  let remainder = data << 10;

  for (let i = 14; i >= 10; i -= 1) {
    if (((remainder >>> i) & 1) !== 0) remainder ^= FORMAT_DIVISOR << (i - 10);
  }

  return ((data << 10) | remainder) ^ FORMAT_XOR_MASK;
}

function drawFormatBits(matrix, mask) {
  const size = matrix.modules.length;
  const bits = createFormatBits(mask);
  const getBit = index => ((bits >>> index) & 1) !== 0;

  for (let i = 0; i <= 5; i += 1) setFunctionModule(matrix, i, 8, getBit(i));
  setFunctionModule(matrix, 7, 8, getBit(6));
  setFunctionModule(matrix, 8, 8, getBit(7));
  setFunctionModule(matrix, 8, 7, getBit(8));
  for (let i = 9; i < 15; i += 1) setFunctionModule(matrix, 8, 14 - i, getBit(i));

  for (let i = 0; i < 8; i += 1) setFunctionModule(matrix, 8, size - 1 - i, getBit(i));
  for (let i = 8; i < 15; i += 1) setFunctionModule(matrix, size - 15 + i, 8, getBit(i));
  setFunctionModule(matrix, size - 8, 8, true);
}

function chooseVersion(bytes) {
  const versionInfo = QR_VERSIONS.find(({ dataCodewords }) => bytes.length <= dataCodewords - 2);
  if (!versionInfo) {
    throw new Error('QR value is too long for this kiosk receipt code.');
  }
  return versionInfo;
}

function createQrMatrix(value) {
  const bytes = Array.from(textEncoder.encode(value));
  const { version, dataCodewords, eccCodewords } = chooseVersion(bytes);
  const data = createDataCodewords(bytes, dataCodewords);
  const ecc = createErrorCorrection(data, eccCodewords);
  const matrix = createMatrix(version * 4 + 17);
  const mask = 0;

  drawFunctionPatterns(matrix, version);
  drawData(matrix, [...data, ...ecc], mask);
  drawFormatBits(matrix, mask);

  return matrix.modules;
}

export default function MockQrCode({ value, label = 'mock purchase qr code' }) {
  const modules = createQrMatrix(value);
  const quietZone = 4;
  const size = modules.length;
  const viewBoxSize = size + quietZone * 2;

  return (
    <svg
      className="mock-qr"
      role="img"
      aria-label={label}
      viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
      shapeRendering="crispEdges"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width={viewBoxSize} height={viewBoxSize} fill="#fff" />
      {modules.map((row, rowIndex) =>
        row.map((active, colIndex) =>
          active ? (
            <rect
              fill="#000"
              height="1"
              key={`${rowIndex}-${colIndex}`}
              width="1"
              x={colIndex + quietZone}
              y={rowIndex + quietZone}
            />
          ) : null,
        ),
      )}
    </svg>
  );
}
