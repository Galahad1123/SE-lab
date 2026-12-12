import { createInterface } from 'node:readline';
import { createDefaultCli } from './host/createApp.ts';
const cli=createDefaultCli();
const input=createInterface({input:process.stdin,output:process.stdout,terminal:!!process.stdin.isTTY});
console.log("svg-editor 0.1 — type 'help' for commands");
if (process.stdin.isTTY) input.setPrompt('svg> ');
if (process.stdin.isTTY) input.prompt();
input.on('line',line=>{ const output=cli.execute(line); if (output) console.log(output); if (process.stdin.isTTY) input.prompt(); });
