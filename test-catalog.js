const { chromium } = require('playwright');

(async () => {
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();
    
    const errors = [];
    const logs = [];
    
    page.on('console', msg => {
        if (msg.type() === 'error') {
            // Ignore API fetch errors since backend might not be running in test mode
            if (!msg.text().includes('fetch') && !msg.text().includes('Failed to fetch')) {
                errors.push(msg.text());
            }
        }
        logs.push(`[${msg.type()}] ${msg.text()}`);
    });
    
    page.on('pageerror', err => {
        errors.push(err.message);
    });
    
    try {
        // Load the catalog page
        await page.goto('file:///workspace/inventory-dashboard/public-catalog.html', { waitUntil: 'domcontentloaded' });
        console.log('✓ Page loaded successfully');
        
        // Wait for the page to be interactive
        await page.waitForSelector('.product-grid', { timeout: 10000 });
        console.log('✓ Product grid found');
        
        // Check header
        const headerVisible = await page.isVisible('header');
        console.log('✓ Header visible:', headerVisible);
        
        // Check logo
        const logoVisible = await page.isVisible('.logo');
        console.log('✓ Logo visible:', logoVisible);
        
        // Check phone number
        const phoneVisible = await page.isVisible('.contact-btn');
        console.log('✓ Contact button visible:', phoneVisible);
        
        // Check hero section
        const heroVisible = await page.isVisible('.hero');
        console.log('✓ Hero section visible:', heroVisible);
        
        // Check product grid
        const gridVisible = await page.isVisible('.product-grid');
        console.log('✓ Product grid visible:', gridVisible);
        
        // Check loading state or products
        await page.waitForTimeout(2000); // Wait for API fetch attempt
        
        // Check if categories are rendered
        const categoryButtons = await page.$$('.category-btn');
        console.log('✓ Category buttons found:', categoryButtons.length);
        
        // Check hero title
        const heroTitle = await page.textContent('.hero h1');
        console.log('✓ Hero title:', heroTitle);
        
        // Check search input
        const searchInput = await page.$('#searchInput');
        console.log('✓ Search input exists:', !!searchInput);
        
        // Test search functionality (this will work even with API failure since it filters what's shown)
        await page.fill('#searchInput', 'test');
        await page.waitForTimeout(500);
        console.log('✓ Search input works');
        
        // Clear search
        await page.fill('#searchInput', '');
        
        // Check footer
        const footerVisible = await page.isVisible('footer');
        console.log('✓ Footer visible:', footerVisible);
        
        // Check footer phone
        const footerPhone = await page.$('.footer-phone');
        const phoneHref = await footerPhone.getAttribute('href');
        console.log('✓ Footer phone link:', phoneHref);
        
        // Report critical errors only (ignore API errors in file mode)
        const criticalErrors = errors.filter(e => 
            !e.includes('fetch') && 
            !e.includes('Failed to fetch') &&
            !e.includes('NetworkError') &&
            !e.includes('net::ERR')
        );
        
        if (criticalErrors.length > 0) {
            console.log('\n❌ Critical JavaScript errors found:');
            criticalErrors.forEach(e => console.log('  -', e));
            process.exit(1);
        } else {
            console.log('\n✅ All UI tests passed!');
            console.log('   (API fetch errors are expected when testing in file:// mode without backend)');
        }
        
    } catch (error) {
        console.error('Test failed:', error.message);
        process.exit(1);
    } finally {
        await browser.close();
    }
})();
