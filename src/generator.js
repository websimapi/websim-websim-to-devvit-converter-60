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

export async function generateDevvitZip(meta, assets, includeReadme, launchMode) {
    const zip = new JSZip();
    const project = meta.project;
    const slug = project.slug || 'reddit-game';
    const title = project.title || 'Reddit Game';

    // 1. Root Config
    zip.file('package.json', generatePackageJson(slug));
    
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
    const assetKeys = Object.keys(assets);
    // Simple heuristic for feature detection
    const hasReact = assetKeys.some(k => (k.endsWith('.jsx') || k.endsWith('.tsx') || (typeof assets[k] === 'string' && assets[k].includes('react'))));
    const hasRemotion = assetKeys.some(k => typeof assets[k] === 'string' && (assets[k].includes('@remotion') || assets[k].includes('remotion')));

    client.file('vite.config.ts', generateClientViteConfig({ hasReact, hasRemotion }));

    for (const [path, content] of Object.entries(assets)) {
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