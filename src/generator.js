import JSZip from 'jszip';
import { 
    generatePackageJson, 
    generateDevvitJson, 
    generateClientViteConfig, 
    generateServerViteConfig, 
    tsConfig 
} from './templates.js';
import { getMainTs } from './templates/app.js';
import { generateReadme } from './templates/docs.js';
import { generateLauncherHtml } from './templates/launcher.js';
import { 
    validateScript, 
    setupScript 
} from './templates/scripts.js';
import { 
    simpleLoggerJs,
    webAudioPolyfill,
    socketUtils,
    socketRealtime,
    socketDatabase,
    websimStubsJs,
    avatarInjector,
    jsxDevProxy,
    websimPackageJs,
    protobufInquireStub
} from './templates/polyfills.js';
import { AssetAnalyzer } from './processors.js';

export async function generateDevvitZip(meta, assets, includeReadme, launchMode) {
    const zip = new JSZip();
    const project = meta.project;
    const slug = project.slug || 'reddit-game';
    const title = project.title || 'Reddit Game';
    
    // Process Assets (Analyze & Rewrite)
    const analyzer = new AssetAnalyzer();
    const processedAssets = new Map();

    for (const [path, content] of Object.entries(assets)) {
        const lower = path.toLowerCase();
        if (lower.endsWith('.html')) {
            const { html, extractedScripts } = analyzer.processHTML(content, path);
            processedAssets.set(path, html);
            if (extractedScripts) {
                extractedScripts.forEach(s => processedAssets.set(s.filename, s.content));
            }
        } else if (lower.endsWith('.css')) {
            processedAssets.set(path, analyzer.processCSS(content, path));
        } else if (/\.(js|jsx|ts|tsx|mjs)$/i.test(lower)) {
            processedAssets.set(path, analyzer.processJS(content, path));
        } else {
            processedAssets.set(path, content);
        }
    }

    // 1. Root Config
    // Pass detected dependencies to package.json
    zip.file('package.json', generatePackageJson(slug, analyzer.dependencies));
    
    const entrypoints = launchMode === 'expanded' ? {
        "default": { "entry": "launcher.html", "height": "tall", "inline": true },
        "game": { "entry": "index.html", "height": "fullscreen", "inline": false }
    } : {
        "default": { "entry": "index.html", "height": "tall", "inline": true }
    };
    
    zip.file('devvit.json', generateDevvitJson(slug, entrypoints));
    zip.file('tsconfig.json', tsConfig);
    zip.file('.gitignore', 'node_modules\ndist\n.env\n');

    if (includeReadme) {
        zip.file('README.md', generateReadme(title, `https://websim.ai/p/${project.id}`));
    }

    // 2. Scripts
    const scripts = zip.folder('scripts');
    scripts.file('setup.js', setupScript);
    scripts.file('validate.js', validateScript);

    // 3. Source
    const src = zip.folder('src');
    const client = src.folder('client');
    const server = src.folder('server');

    // 3a. Client Assets
    const hasReact = !!(analyzer.dependencies['react'] || analyzer.globalShims.has('react'));
    const hasRemotion = !!(analyzer.dependencies['remotion'] || analyzer.dependencies['@remotion/player']);

    client.file('vite.config.ts', generateClientViteConfig({ hasReact, hasRemotion }));

    for (const [path, content] of processedAssets.entries()) {
        client.file(path, content);
    }

    // Polyfills
    client.file('websim_polyfills.js', [
        simpleLoggerJs,
        webAudioPolyfill,
        socketUtils,
        socketRealtime,
        socketDatabase,
        websimStubsJs,
        avatarInjector
    ].join('\n'));
    
    client.file('jsx-dev-proxy.js', jsxDevProxy);
    client.file('websim_package.js', websimPackageJs);
    client.file('protobuf-inquire-stub.js', protobufInquireStub);

    if (launchMode === 'expanded') {
        client.file('launcher.html', generateLauncherHtml(title, project.thumbnail_url));
    }

    // 3b. Server
    server.file('vite.config.ts', generateServerViteConfig());
    server.file('index.ts', getMainTs(title));

    // 4. Products (Tips)
    // Supports 5, 25, 50 gold standard tip amounts
    zip.file("products.json", JSON.stringify({
        "$schema": "https://developers.reddit.com/schema/products.json",
        "products": [
            {
                "sku": "tip_25_gold",
                "displayName": "25 Gold Tip",
                "description": "Support this project with a 25 gold tip",
                "price": 25,
                "images": { "icon": "https://www.redditstatic.com/gold/awards/icon/gold_25.png" },
                "metadata": { "category": "tip" },
                "accountingType": "INSTANT"
            },
            {
                "sku": "tip_5_gold",
                "displayName": "5 Gold Tip",
                "description": "Support this project with a 5 gold tip",
                "price": 5,
                "images": { "icon": "https://www.redditstatic.com/gold/awards/icon/gold_5.png" },
                "metadata": { "category": "tip" },
                "accountingType": "INSTANT"
            },
            {
                "sku": "tip_50_gold",
                "displayName": "50 Gold Tip",
                "description": "Support this project with a 50 gold tip",
                "price": 50,
                "images": { "icon": "https://www.redditstatic.com/gold/awards/icon/gold_50.png" },
                "metadata": { "category": "tip" },
                "accountingType": "INSTANT"
            }
        ]
    }, null, 2));

    const blob = await zip.generateAsync({ type: 'blob' });
    return { blob, filename: `${slug}.zip` };
}