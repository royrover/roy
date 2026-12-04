const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const fs = require('fs');

puppeteer.use(StealthPlugin());

const channel = process.argv[2] || 'topnews';
const targetUrl = `https://kicksball.com/player/${channel}`;

async function run() {
    const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
    });

    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

    let m3u8Data = null;
    page.on('response', async (response) => {
        if (response.url().includes('/api/stream/v1/authorize')) {
            try {
                const json = await response.json();
                if (json && json.url) m3u8Data = json;
            } catch (e) {}
        }
    });

    try {
        await page.goto(targetUrl, { waitUntil: 'networkidle2', timeout: 60000 });
        const start = Date.now();
        while (!m3u8Data && (Date.now() - start) < 30000) {
            await new Promise(r => setTimeout(r, 1000));
            try {
                await page.evaluate(() => {
                    const v = document.querySelector('video');
                    if (v && v.paused) v.play().catch(() => {});
                });
            } catch (e) {}
        }

        if (m3u8Data) {
            const output = {
                status: 'success',
                channel: channel,
                url: m3u8Data.url,
                expiresIn: m3u8Data.expiresIn,
                timestamp: Math.floor(Date.now() / 1000)
            };
            // บันทึกผลลัพธ์เป็นไฟล์ JSON
            fs.writeFileSync('stream_cache.json', JSON.stringify(output, null, 2));
            console.log("SUCCESS:", JSON.stringify(output));
        } else {
            console.log("ERROR: Failed to get stream");
            process.exit(1);
        }
    } catch (e) {
        console.log("ERROR:", e.message);
        process.exit(1);
    } finally {
        await browser.close();
    }
}

run();
