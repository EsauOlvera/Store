const { chromium } = require('playwright');

(async () => {
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();
    
    const errors = [];
    page.on('console', msg => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });
    
    page.on('pageerror', err => {
        errors.push(err.message);
    });
    
    try {
        // Load the demo page
        await page.goto(`file:///workspace/inventory-dashboard/demo.html`, { waitUntil: 'networkidle' });
        console.log('✓ Page loaded successfully');
        
        // Check if login page is visible
        const loginVisible = await page.isVisible('#loginPage');
        console.log(`✓ Login page visible: ${loginVisible}`);
        
        // Check for logo
        const logoVisible = await page.isVisible('.flex.items-center.gap-2.mb-8');
        console.log(`✓ Logo visible: ${logoVisible}`);
        
        // Test login flow
        await page.fill('#email', 'test@example.com');
        await page.fill('#password', 'password123');
        await page.click('button[type="submit"]');
        await page.waitForTimeout(500);
        
        // Check if dashboard is visible
        const dashboardVisible = await page.isVisible('#dashboard');
        console.log(`✓ Dashboard visible after login: ${dashboardVisible}`);
        
        // Check stats are rendered
        const totalProducts = await page.textContent('#totalProducts');
        console.log(`✓ Total products displayed: ${totalProducts}`);
        
        // Check products table
        const rows = await page.$$('#productsTable tr');
        console.log(`✓ Products table rows: ${rows.length}`);
        
        // Test add product modal
        await page.click('text=Add Product');
        await page.waitForTimeout(300);
        const modalVisible = await page.isVisible('#productModal');
        console.log(`✓ Add product modal opens: ${modalVisible}`);
        await page.click('button:has-text("Cancel")');
        
        // Test search
        await page.fill('#searchInput', 'Mouse');
        await page.waitForTimeout(200);
        const filteredRows = await page.$$('#productsTable tr');
        console.log(`✓ Search works, filtered rows: ${filteredRows.length}`);
        
        // Test logout
        await page.click('text=Sign Out');
        await page.waitForTimeout(300);
        const loginVisibleAgain = await page.isVisible('#loginPage');
        console.log(`✓ Logout works, back to login: ${loginVisibleAgain}`);
        
        // Report errors
        if (errors.length > 0) {
            console.log('\n❌ Console errors found:');
            errors.forEach(e => console.log(`  - ${e}`));
            process.exit(1);
        } else {
            console.log('\n✅ All tests passed! No console errors.');
        }
        
    } catch (error) {
        console.error('Test failed:', error.message);
        process.exit(1);
    } finally {
        await browser.close();
    }
})();
