#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Icon Generator Script for Orchestrate ADK Studio
 * 
 * Generates platform-specific icons from the source SVG.
 * Requires: sharp (npm install sharp)
 * 
 * Usage: node scripts/generate-icons.js
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

async function generateIcons() {
  let sharp;
  try {
    sharp = require('sharp');
  } catch {
    console.log('Installing sharp for icon generation...');
    const { execSync } = require('child_process');
    execSync('npm install sharp --save-dev', { stdio: 'inherit' });
    sharp = require('sharp');
  }

  const sourceIcon = path.join(__dirname, '../public/icon.svg');
  const buildDir = path.join(__dirname, '../build');
  const publicDir = path.join(__dirname, '../public');

  // Ensure build directory exists
  if (!fs.existsSync(buildDir)) {
    fs.mkdirSync(buildDir, { recursive: true });
  }

  // Icon sizes needed
  const sizes = [16, 32, 48, 64, 128, 256, 512, 1024];

  console.log('Generating icons from', sourceIcon);

  // Generate PNG for each size
  for (const size of sizes) {
    const outputPath = path.join(buildDir, `icon-${size}.png`);
    await sharp(sourceIcon)
      .resize(size, size)
      .png()
      .toFile(outputPath);
    console.log(`  Created ${size}x${size} PNG`);
  }

  // Create main icon.png (512x512) for Electron
  const mainIconPath = path.join(publicDir, 'icon.png');
  await sharp(sourceIcon)
    .resize(512, 512)
    .png()
    .toFile(mainIconPath);
  console.log('  Created public/icon.png (512x512)');

  // Copy to build folder too
  fs.copyFileSync(mainIconPath, path.join(buildDir, 'icon.png'));

  // Create Linux icons folder
  const linuxIconsDir = path.join(buildDir, 'icons');
  if (!fs.existsSync(linuxIconsDir)) {
    fs.mkdirSync(linuxIconsDir, { recursive: true });
  }

  for (const size of [16, 32, 48, 64, 128, 256, 512]) {
    const src = path.join(buildDir, `icon-${size}.png`);
    const dest = path.join(linuxIconsDir, `${size}x${size}.png`);
    fs.copyFileSync(src, dest);
  }
  console.log('  Created Linux icons folder');

  // Generate macOS .icns if on Mac
  if (process.platform === 'darwin') {
    try {
      const iconsetDir = path.join(buildDir, 'icon.iconset');
      if (!fs.existsSync(iconsetDir)) {
        fs.mkdirSync(iconsetDir, { recursive: true });
      }
      
      fs.copyFileSync(path.join(buildDir, 'icon-16.png'), path.join(iconsetDir, 'icon_16x16.png'));
      fs.copyFileSync(path.join(buildDir, 'icon-32.png'), path.join(iconsetDir, 'icon_16x16@2x.png'));
      fs.copyFileSync(path.join(buildDir, 'icon-32.png'), path.join(iconsetDir, 'icon_32x32.png'));
      fs.copyFileSync(path.join(buildDir, 'icon-64.png'), path.join(iconsetDir, 'icon_32x32@2x.png'));
      fs.copyFileSync(path.join(buildDir, 'icon-128.png'), path.join(iconsetDir, 'icon_128x128.png'));
      fs.copyFileSync(path.join(buildDir, 'icon-256.png'), path.join(iconsetDir, 'icon_128x128@2x.png'));
      fs.copyFileSync(path.join(buildDir, 'icon-256.png'), path.join(iconsetDir, 'icon_256x256.png'));
      fs.copyFileSync(path.join(buildDir, 'icon-512.png'), path.join(iconsetDir, 'icon_256x256@2x.png'));
      fs.copyFileSync(path.join(buildDir, 'icon-512.png'), path.join(iconsetDir, 'icon_512x512.png'));
      fs.copyFileSync(path.join(buildDir, 'icon-1024.png'), path.join(iconsetDir, 'icon_512x512@2x.png'));
      
      execSync(`iconutil -c icns "${iconsetDir}"`, { cwd: buildDir });
      fs.rmSync(iconsetDir, { recursive: true });
      console.log('  Created macOS icon.icns');
    } catch (e) {
      console.log('  Could not create .icns (macOS only):', e.message);
    }
  }

  console.log('\nIcon generation complete!');
}

generateIcons().catch(console.error);
