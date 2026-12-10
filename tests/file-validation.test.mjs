import test from 'node:test';
import assert from 'node:assert/strict';
import { getCvFileError, getImageFileError } from '../src/utils/fileValidation.js';
const file = (name, type, size = 100) => ({ name, type, size });
const cvCases = [
  [file('cv.pdf','application/pdf'), true],
  [file('CV.PDF',''), true],
  [file('cv.pdf','application/octet-stream'), true],
  [file('cv.pdf','application/pdf',5*1024*1024), true],
  [file('cv.pdf','application/pdf',5*1024*1024+1), false],
  [file('cv.pdf','application/pdf',0), false],
  [file('cv.exe','application/pdf'), false],
  [file('cv.pdf','text/html'), false],
  [null,false],
];
const imageCases = [
  [file('photo.jpg','image/jpeg'),true],
  [file('photo.webp','image/webp'),true],
  [file('photo.png','image/png'),true],
  [file('photo.svg','image/svg+xml'),true],
  [file('photo.heic',''),true],
  [file('photo','application/octet-stream'),true],
  [file('photo.png','text/html'),false],
  [file('photo.png','image/png',0),false],
  [null,false],
];
for (const [i,[value,valid]] of cvCases.entries()) test(`CV case ${i+1}`,()=>assert.equal(!getCvFileError(value),valid));
for (const [i,[value,valid]] of imageCases.entries()) test(`Image case ${i+1}`,()=>assert.equal(!getImageFileError(value),valid));
