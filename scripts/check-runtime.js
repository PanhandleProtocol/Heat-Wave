import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer';

async function main() {
    const indexFile = resolve('index.html');
    const fileUrl = pathToFileURL(indexFile).toString();

    const browser = await puppeteer.launch({
        headless: 'new',
        args: ['--allow-file-access-from-files']
    });

    const page = await browser.newPage();

    page.on('console', msg => {
        const text = msg.text();
        console.log(`[console:${msg.type()}] ${text}`);
    });

    page.on('pageerror', error => {
        console.error('[pageerror]', error);
    });

    await page.goto(fileUrl, {
        waitUntil: ['load', 'domcontentloaded']
    });

    await new Promise(resolve => setTimeout(resolve, 8000));
    await browser.close();
}

main().catch(err => {
    console.error(err);
    process.exit(1);
});
