figma.showUI(__html__, { width: 440, height: 620 });
setTimeout(() => {
  figma.ui.postMessage({ type: "status", message: "Plugin loaded. Paste token JSON and click Sync Tokens.", isError: false });
}, 100);

const ENGINE_NAME = "Token Engine by Messay Denbel";
const MODE_NAMES = ["Light", "Dark", "High Contrast", "Desktop", "Tablet", "Mobile"];
const MODE_KEY_MAP = {
  light: "Light",
  dark: "Dark",
  highcontrast: "High Contrast",
  high_contrast: "High Contrast",
  "high-contrast": "High Contrast",
  "high contrast": "High Contrast",
  desktop: "Desktop",
  tablet: "Tablet",
  mobile: "Mobile",
};
const CONFIG_KEYS = new Set([
  "plugin_requirement",
  "engine_logic",
  "token_categories",
  "sync_requirements",
  "ui_features",
  "formats",
  "modifiers",
  "properties",
  "types",
  "logic",
  "composition",
  "figma_mapping",
  "external_sync",
  "responsive_breakpoints",
  "interaction",
]);

function showStatus(message, isError) {
  figma.notify(message);
  figma.ui.postMessage({ type: "status", message, isError: Boolean(isError) });
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function cleanPathPart(value) {
  return String(value).trim().replace(/^\/+|\/+$/g, "");
}

function tokenPath(pathParts) {
  return pathParts.map(cleanPathPart).filter(Boolean).join("/") || "value";
}

function normalizePath(path) {
  return String(path).replace(/[{}]/g, "").replace(/\./g, "/").replace(/^\/+|\/+$/g, "");
}

function getModeName(key) {
  return MODE_KEY_MAP[String(key).trim().toLowerCase()];
}

function isModeObject(value) {
  return isPlainObject(value) && Object.keys(value).some((key) => getModeName(key));
}

function getModeValues(value) {
  if (!isModeObject(value)) {
    return { default: value };
  }

  const modeValues = {};
  for (const [key, modeValue] of Object.entries(value)) {
    const modeName = getModeName(key);
    if (modeName) {
      modeValues[modeName] = modeValue;
    }
  }

  return modeValues;
}

function colorFromHex(value) {
  const hex = String(value).trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{3,8}$/.test(hex)) {
    return null;
  }

  const fullHex = hex.length === 3 || hex.length === 4
    ? hex.split("").map((char) => char + char).join("")
    : hex;

  if (fullHex.length !== 6 && fullHex.length !== 8) {
    return null;
  }

  return {
    r: parseInt(fullHex.slice(0, 2), 16) / 255,
    g: parseInt(fullHex.slice(2, 4), 16) / 255,
    b: parseInt(fullHex.slice(4, 6), 16) / 255,
    a: fullHex.length === 8 ? parseInt(fullHex.slice(6, 8), 16) / 255 : 1,
  };
}

function colorFromRgb(value) {
  const match = String(value).trim().match(/^rgba?\(([^)]+)\)$/i);
  if (!match) {
    return null;
  }

  const parts = match[1].split(",").map((part) => part.trim());
  if (parts.length < 3) {
    return null;
  }

  return {
    r: Math.max(0, Math.min(255, parseFloat(parts[0]))) / 255,
    g: Math.max(0, Math.min(255, parseFloat(parts[1]))) / 255,
    b: Math.max(0, Math.min(255, parseFloat(parts[2]))) / 255,
    a: parts[3] === undefined ? 1 : Math.max(0, Math.min(1, parseFloat(parts[3]))),
  };
}

function hueToRgb(p, q, t) {
  let nextT = t;
  if (nextT < 0) nextT += 1;
  if (nextT > 1) nextT -= 1;
  if (nextT < 1 / 6) return p + (q - p) * 6 * nextT;
  if (nextT < 1 / 2) return q;
  if (nextT < 2 / 3) return p + (q - p) * (2 / 3 - nextT) * 6;
  return p;
}

function colorFromHsl(value) {
  const match = String(value).trim().match(/^hsla?\(([^)]+)\)$/i);
  if (!match) {
    return null;
  }

  const parts = match[1].split(",").map((part) => part.trim().replace("%", ""));
  const h = (((parseFloat(parts[0]) % 360) + 360) % 360) / 360;
  const s = Math.max(0, Math.min(100, parseFloat(parts[1]))) / 100;
  const l = Math.max(0, Math.min(100, parseFloat(parts[2]))) / 100;
  const a = parts[3] === undefined ? 1 : Math.max(0, Math.min(1, parseFloat(parts[3])));

  if (s === 0) {
    return { r: l, g: l, b: l, a };
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: hueToRgb(p, q, h + 1 / 3),
    g: hueToRgb(p, q, h),
    b: hueToRgb(p, q, h - 1 / 3),
    a,
  };
}

function isColorObject(value) {
  return isPlainObject(value) && typeof value.r === "number" && typeof value.g === "number" && typeof value.b === "number";
}

function normalizeColor(value) {
  if (isColorObject(value)) {
    return { r: value.r, g: value.g, b: value.b, a: value.a === undefined ? 1 : value.a };
  }

  if (typeof value !== "string") {
    return null;
  }

  return colorFromHex(value) || colorFromRgb(value) || colorFromHsl(value);
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

function mixColors(a, b, amount) {
  const ratio = clamp01(amount);
  return {
    r: a.r + (b.r - a.r) * ratio,
    g: a.g + (b.g - a.g) * ratio,
    b: a.b + (b.b - a.b) * ratio,
    a: (a.a === undefined ? 1 : a.a) + ((b.a === undefined ? 1 : b.a) - (a.a === undefined ? 1 : a.a)) * ratio,
  };
}

function applyColorModifier(name, args) {
  const base = normalizeColor(args[0]);
  if (!base) {
    return args[0];
  }

  const amount = parseFloat(args[1]) / (String(args[1]).includes("%") ? 100 : 1);
  if (name === "lighten") {
    return mixColors(base, { r: 1, g: 1, b: 1, a: base.a === undefined ? 1 : base.a }, amount);
  }
  if (name === "darken") {
    return mixColors(base, { r: 0, g: 0, b: 0, a: base.a === undefined ? 1 : base.a }, amount);
  }
  if (name === "alpha") {
    return { r: base.r, g: base.g, b: base.b, a: clamp01(amount) };
  }
  if (name === "mix") {
    const mixColor = normalizeColor(args[1]);
    const mixAmount = parseFloat(args[2]) / (String(args[2]).includes("%") ? 100 : 1);
    return mixColor ? mixColors(base, mixColor, mixAmount) : base;
  }

  return base;
}

function evaluateMath(value) {
  const expression = String(value).replace(/(-?\d+(?:\.\d+)?)(px|rem|%)/g, "$1").trim();
  if (!/^[\d+\-*/().\s]+$/.test(expression)) {
    return value;
  }

  try {
    return Function(`"use strict"; return (${expression});`)();
  } catch (error) {
    return value;
  }
}

function collectTokens(node, pathParts, tokens, inheritedType) {
  if (!isPlainObject(node)) {
    tokens.push({ path: tokenPath(pathParts), value: node, type: inheritedType });
    return;
  }

  const ownType = node.$type || node.type || inheritedType;
  if (Object.prototype.hasOwnProperty.call(node, "$value")) {
    tokens.push({ path: tokenPath(pathParts), value: node.$value, type: ownType });
    return;
  }

  if (isModeObject(node) || isColorObject(node)) {
    tokens.push({ path: tokenPath(pathParts), value: node, type: ownType });
    return;
  }

  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith("$") || CONFIG_KEYS.has(key)) {
      continue;
    }

    collectTokens(value, pathParts.concat(key), tokens, ownType);
  }
}

function makeTokenIndex(tokens) {
  const index = {};
  for (const token of tokens) {
    index[token.path] = token;
    index[token.path.replace(/\//g, ".")] = token;
  }
  return index;
}

function resolveAlias(value, tokenIndex, seenPaths) {
  if (typeof value !== "string") {
    return value;
  }

  return value.replace(/\{([^}]+)\}/g, (match, rawPath) => {
    const path = normalizePath(rawPath);
    if (seenPaths.has(path)) {
      return match;
    }

    const target = tokenIndex[path] || tokenIndex[path.replace(/\//g, ".")];
    if (!target) {
      return match;
    }

    seenPaths.add(path);
    const targetValue = resolveValue(target.value, tokenIndex, seenPaths);
    seenPaths.delete(path);
    return isPlainObject(targetValue) ? match : String(targetValue);
  });
}

function resolveFunction(value, tokenIndex, seenPaths) {
  if (typeof value !== "string") {
    return value;
  }

  const match = value.trim().match(/^(lighten|darken|alpha|mix)\((.*)\)$/i);
  if (!match) {
    return value;
  }

  const args = match[2].split(",").map((part) => resolveValue(part.trim(), tokenIndex, seenPaths));
  return applyColorModifier(match[1].toLowerCase(), args);
}

function resolveValue(value, tokenIndex, seenPaths) {
  if (Array.isArray(value)) {
    return value.map((item) => resolveValue(item, tokenIndex, seenPaths));
  }

  if (isPlainObject(value)) {
    const result = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = resolveValue(item, tokenIndex, seenPaths);
    }
    return result;
  }

  const withAliases = resolveAlias(value, tokenIndex, seenPaths);
  const withFunction = resolveFunction(withAliases, tokenIndex, seenPaths);
  return typeof withFunction === "string" ? evaluateMath(withFunction) : withFunction;
}

function inferCategory(token) {
  const firstPath = token.path.split("/")[0].toLowerCase();
  const type = String(token.type || "").toLowerCase();
  if (firstPath === "color" || type === "color" || normalizeColor(token.value)) return "color";
  if (firstPath === "typography" || type === "typography") return "typography";
  if (firstPath === "effects" || firstPath === "effect" || type.includes("shadow") || type.includes("blur")) return "effects";
  return "variables";
}

function inferVariableType(value, tokenType) {
  const type = String(tokenType || "").toLowerCase();
  if (type === "color" || normalizeColor(value)) return "COLOR";
  if (typeof value === "number") return "FLOAT";
  if (typeof value === "boolean") return "BOOLEAN";
  if (typeof value === "string" && !Number.isNaN(parseFloat(value)) && /^(number|dimension|spacing|sizing|borderradius|borderwidth|fontsize)$/.test(type)) {
    return "FLOAT";
  }
  return "STRING";
}

function normalizeVariableValue(value, variableType) {
  if (variableType === "COLOR") return normalizeColor(value);
  if (variableType === "FLOAT") return typeof value === "number" ? value : parseFloat(value);
  if (variableType === "BOOLEAN") return Boolean(value);
  if (isPlainObject(value) || Array.isArray(value)) return JSON.stringify(value);
  return String(value);
}

function canSetValue(value, variableType) {
  if (variableType === "COLOR") return isColorObject(value);
  if (variableType === "FLOAT") return typeof value === "number" && !Number.isNaN(value);
  if (variableType === "BOOLEAN") return typeof value === "boolean";
  return typeof value === "string";
}

function createCollection(name) {
  const collection = figma.variables.createVariableCollection(name);
  const modeIds = {};
  const existingModes = typeof collection.getModes === "function" ? collection.getModes() : collection.modes;
  const firstMode = existingModes && existingModes[0];

  if (!firstMode) {
    throw new Error("Figma did not create a default variable mode.");
  }

  const firstModeId = firstMode.modeId || firstMode.id;

  if (!firstModeId) {
    throw new Error("Figma did not return a usable default mode id.");
  }

  if (typeof collection.renameMode === "function") {
    collection.renameMode(firstModeId, MODE_NAMES[0]);
  }

  modeIds[MODE_NAMES[0]] = firstModeId;
  modeIds.default = firstModeId;

  return { collection, modeIds };
}

function setVariableValues(variable, modeValues, modeIds, variableType) {
  const firstValue = Object.prototype.hasOwnProperty.call(modeValues, "default")
    ? modeValues.default
    : Object.values(modeValues)[0];

  for (const modeName of Object.keys(modeIds)) {
    if (modeName === "default") {
      continue;
    }

    const rawValue = Object.prototype.hasOwnProperty.call(modeValues, modeName) ? modeValues[modeName] : firstValue;
    const value = normalizeVariableValue(rawValue, variableType);
    if (canSetValue(value, variableType)) {
      variable.setValueForMode(modeIds[modeName], value);
    }
  }
}

function ensureMode(collection, modeIds, modeName) {
  if (modeIds[modeName]) {
    return;
  }

  if (typeof collection.addMode !== "function") {
    return;
  }

  modeIds[modeName] = collection.addMode(modeName);
}

function createVariable(name, collection, variableType) {
  try {
    return figma.variables.createVariable(name, collection, variableType);
  } catch (error) {
    if (collection && collection.id) {
      return figma.variables.createVariable(name, collection.id, variableType);
    }

    throw error;
  }
}

function createPaintStyle(token, value, collectionName) {
  const color = normalizeColor(value);
  if (!color) return false;

  const style = figma.createPaintStyle();
  style.name = `${collectionName}/${token.path}`;
  style.paints = [{ type: "SOLID", color: { r: color.r, g: color.g, b: color.b }, opacity: color.a === undefined ? 1 : color.a }];
  return true;
}

function fontWeightToStyle(fontWeight) {
  const weight = String(fontWeight || "Regular").trim().toLowerCase();
  const weightMap = {
    "100": "Thin",
    "200": "Extra Light",
    "300": "Light",
    "400": "Regular",
    normal: "Regular",
    regular: "Regular",
    "500": "Medium",
    medium: "Medium",
    "600": "Semi Bold",
    semibold: "Semi Bold",
    "semi bold": "Semi Bold",
    "700": "Bold",
    bold: "Bold",
    "800": "Extra Bold",
    extrabold: "Extra Bold",
    "extra bold": "Extra Bold",
    "900": "Black",
    black: "Black",
  };

  return weightMap[weight] || String(fontWeight || "Regular");
}

async function createTextStyle(token, value, collectionName) {
  if (!isPlainObject(value)) return false;

  const fontFamily = value.fontFamily || value.family || "Inter";
  const styleName = fontWeightToStyle(value.fontWeight || value.weight || "Regular");

  await figma.loadFontAsync({ family: fontFamily, style: styleName });

  const style = figma.createTextStyle();
  style.name = `${collectionName}/${token.path}`;
  style.fontName = { family: fontFamily, style: styleName };
  if (value.fontSize !== undefined) style.fontSize = normalizeVariableValue(value.fontSize, "FLOAT");
  if (value.lineHeight !== undefined) style.lineHeight = { value: normalizeVariableValue(value.lineHeight, "FLOAT"), unit: "PIXELS" };
  if (value.letterSpacing !== undefined) style.letterSpacing = { value: normalizeVariableValue(value.letterSpacing, "FLOAT"), unit: "PIXELS" };
  if (value.paragraphSpacing !== undefined) style.paragraphSpacing = normalizeVariableValue(value.paragraphSpacing, "FLOAT");
  return true;
}

function normalizeEffect(effect) {
  if (!isPlainObject(effect)) return null;
  const type = String(effect.type || effect.$type || "dropShadow").toLowerCase();
  const color = normalizeColor(effect.color || "rgba(0, 0, 0, 0.25)") || { r: 0, g: 0, b: 0, a: 0.25 };

  if (type.includes("blur") && !type.includes("shadow")) {
    return {
      type: "LAYER_BLUR",
      visible: true,
      radius: normalizeVariableValue(effect.radius || effect.blur || 4, "FLOAT"),
    };
  }

  return {
    type: type.includes("inner") ? "INNER_SHADOW" : "DROP_SHADOW",
    visible: true,
    color,
    offset: {
      x: normalizeVariableValue(effect.x || effect.offsetX || 0, "FLOAT"),
      y: normalizeVariableValue(effect.y || effect.offsetY || 2, "FLOAT"),
    },
    radius: normalizeVariableValue(effect.blur || effect.radius || 4, "FLOAT"),
    spread: normalizeVariableValue(effect.spread || 0, "FLOAT"),
    blendMode: "NORMAL",
  };
}

function createEffectStyle(token, value, collectionName) {
  const effects = Array.isArray(value) ? value.map(normalizeEffect).filter(Boolean) : [normalizeEffect(value)].filter(Boolean);
  if (effects.length === 0) return false;

  const style = figma.createEffectStyle();
  style.name = `${collectionName}/${token.path}`;
  style.effects = effects;
  return true;
}

figma.ui.onmessage = async (msg) => {
  if (msg.type !== "import-json") return;

  try {
    let data;
    try {
      data = JSON.parse(msg.json);
    } catch (error) {
      showStatus("Invalid JSON. Please check the pasted value.", true);
      return;
    }

    const collectionName = (msg.collectionName || "").trim() || ENGINE_NAME;
    const tokens = [];
    collectTokens(data, [], tokens);

    if (tokens.length === 0) {
      if (data.plugin_requirement) {
        showStatus("Requirement JSON loaded. Paste token JSON with values to create Figma variables.", true);
        return;
      }

      showStatus("No token values found. Add $value tokens or plain JSON token values.", true);
      return;
    }

    if (!figma.variables || !figma.variables.createVariableCollection || !figma.variables.createVariable) {
      showStatus("This Figma version/account does not expose the Variables API to this plugin.", true);
      return;
    }

    const tokenIndex = makeTokenIndex(tokens);
    const { collection, modeIds } = createCollection(collectionName);
    const stats = { variables: 0, paintStyles: 0, textStyles: 0, effectStyles: 0, skipped: 0 };
    let firstError = "";

    for (const token of tokens) {
      try {
        const resolvedValue = resolveValue(token.value, tokenIndex, new Set([token.path]));
        const modeValues = getModeValues(resolvedValue);
        const firstValue = Object.prototype.hasOwnProperty.call(modeValues, "default")
          ? modeValues.default
          : Object.values(modeValues)[0];
        const category = inferCategory({ path: token.path, type: token.type, value: firstValue });

        for (const modeName of Object.keys(modeValues)) {
          if (modeName !== "default") {
            ensureMode(collection, modeIds, modeName);
          }
        }

        const variableType = inferVariableType(firstValue, token.type);
        const variable = createVariable(token.path, collection, variableType);
        setVariableValues(variable, modeValues, modeIds, variableType);
        stats.variables++;

        try {
          if (category === "color" && createPaintStyle(token, firstValue, collectionName)) {
            stats.paintStyles++;
          } else if (category === "typography" && await createTextStyle(token, firstValue, collectionName)) {
            stats.textStyles++;
          } else if (category === "effects" && createEffectStyle(token, firstValue, collectionName)) {
            stats.effectStyles++;
          }
        } catch (styleError) {
          stats.skipped++;
          if (!firstError) {
            firstError = `${token.path} style: ${styleError.message || styleError}`;
          }
        }
      } catch (error) {
        stats.skipped++;
        if (!firstError) {
          firstError = `${token.path}: ${error.message || error}`;
        }
      }
    }

    if (stats.variables + stats.paintStyles + stats.textStyles + stats.effectStyles === 0) {
      showStatus(firstError || "No Figma tokens were created.", true);
      return;
    }

    const errorMessage = firstError ? ` First issue: ${firstError}` : "";
    showStatus(
      `Created ${stats.variables} variables, ${stats.paintStyles} color styles, ${stats.textStyles} text styles, ${stats.effectStyles} effect styles. Skipped ${stats.skipped}.${errorMessage}`,
      stats.skipped > 0
    );
  } catch (error) {
    showStatus(`Plugin error: ${error.message || error}`, true);
  }
};
