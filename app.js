document.addEventListener('DOMContentLoaded', () => {

    const MAX_CHART_POINTS = 30; // Max data points for REAL-TIME charts
    let client = null; // MQTT Client
    let historyChartInstance = null; // For the modal chart
    let realTimeCharts = {}; // Object to hold all real-time chart instances
    
    // ===== 1. DOM ELEMENT REFERENCES =====
    const sidebarLinks = document.querySelectorAll('.sidebar-link');
    const pageContents = document.querySelectorAll('.page-content');
    const mainContainer = document.querySelector('.container');
    
    // Toggles
    const toggleAnalyticsBtn = document.getElementById('btn-toggle-analytics');
    const toggleSidebarBtn = document.getElementById('btn-toggle-sidebar');

    // Settings
    const themeLightBtn = document.getElementById('btn-theme-light');
    const themeDarkBtn = document.getElementById('btn-theme-dark');
    const titleInput = document.getElementById('site-title-input');
    const titleSaveBtn = document.getElementById('btn-save-title');
    const titleDisplay = document.getElementById('site-title-display');
    const colorPicker = document.getElementById('accent-color-picker');
    const colorValueDisplay = document.getElementById('color-value-display');
    const layoutCompactBtn = document.getElementById('btn-layout-compact');
    const layoutWideBtn = document.getElementById('btn-layout-wide');

    // Home Page Tile Editing
    const editTilesBtn = document.getElementById('btn-edit-tiles');
    const editableTitles = document.querySelectorAll('.editable-title');
    
    // History Modal
    const historyModalBackdrop = document.getElementById('history-modal-backdrop');
    const historyModalCloseBtn = document.getElementById('history-modal-close');
    const historyGraphButtons = document.querySelectorAll('.btn-history-graph');
    const historyModalTitle = document.getElementById('history-modal-title');
    const historyChartCanvas = document.getElementById('historyChartCanvas');

    // MQTT
    const connectBtn = document.getElementById('btn-connect');
    const disconnectBtn = document.getElementById('btn-disconnect');
    const statusBadge = document.getElementById('mqtt-status');
    const brokerUrlInput = document.getElementById('broker-url');
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const namespaceInput = document.getElementById('namespace');
    const deviceIdInput = document.getElementById('device-id');

    // Control Panel
    const loadToggleButtons = document.querySelectorAll('.btn-toggle-cmd');
    const modeButtons = document.querySelectorAll('.mode-control .btn');

    let isEditingTiles = false;
    
    // ===== 2. INITIALIZATION & SETTINGS =====

    function loadSettings() {
        // Light/Dark Theme
        const savedTheme = localStorage.getItem('dashboardTheme') || 'light';
        setThemeMode(savedTheme);

        // Accent Color
        const savedAccent = localStorage.getItem('dashboardAccent') || '#6a5af9';
        setAccentColor(savedAccent);
        colorPicker.value = savedAccent; // Sync picker
        
        // Layout Template
        const savedLayout = localStorage.getItem('dashboardLayout') || 'compact';
        setLayout(savedLayout);

        // Site Title
        const savedTitle = localStorage.getItem('dashboardTitle') || 'Team Spark - Load Manager';
        titleInput.value = savedTitle;
        titleDisplay.textContent = savedTitle;
        
        // Analytics Toggle
        const analyticsHidden = localStorage.getItem('analyticsHidden') === 'true';
        setAnalyticsVisibility(!analyticsHidden);
        
        // Sidebar Toggle
        const sidebarCollapsed = localStorage.getItem('sidebarCollapsed') === 'true';
        setSidebarCollapsed(sidebarCollapsed);

        // Home Tile Names
        editableTitles.forEach(titleEl => {
            const tileId = titleEl.dataset.tileId;
            const savedName = localStorage.getItem(`tileName-${tileId}`);
            if (savedName) {
                titleEl.textContent = savedName;
            }
        });
    }

    // --- Settings Event Listeners ---
    themeLightBtn.addEventListener('click', () => setThemeMode('light'));
    themeDarkBtn.addEventListener('click', () => setThemeMode('dark'));
    layoutCompactBtn.addEventListener('click', () => setLayout('compact'));
    layoutWideBtn.addEventListener('click', () => setLayout('wide'));
    
    titleSaveBtn.addEventListener('click', () => {
        const newTitle = titleInput.value;
        titleDisplay.textContent = newTitle;
        localStorage.setItem('dashboardTitle', newTitle);
    });
    
    toggleAnalyticsBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const isHidden = mainContainer.classList.contains('analytics-hidden');
        setAnalyticsVisibility(isHidden); // isHidden is true, so we pass true to show it
    });
    
    toggleSidebarBtn.addEventListener('click', () => {
        const isCollapsed = mainContainer.classList.contains('sidebar-collapsed');
        setSidebarCollapsed(!isCollapsed);
    });
    
    // Updated Accent Color Listener
    colorPicker.addEventListener('input', (e) => {
        setAccentColor(e.target.value);
    });

    // --- Settings Helper Functions ---
    function setThemeMode(theme) {
        if (theme === 'dark') {
            document.body.classList.add('dark-mode');
            themeLightBtn.classList.remove('active');
            themeDarkBtn.classList.add('active');
        } else {
            document.body.classList.remove('dark-mode');
            themeLightBtn.classList.add('active');
            themeDarkBtn.classList.remove('active');
        }
        localStorage.setItem('dashboardTheme', theme);
    }

    // New: Converts hex to RGB and sets CSS variables
    function setAccentColor(hex) {
        // 1. Convert hex to R, G, B
        let r = 0, g = 0, b = 0;
        if (hex.length == 4) { // #RGB
            r = parseInt(hex[1] + hex[1], 16);
            g = parseInt(hex[2] + hex[2], 16);
            b = parseInt(hex[3] + hex[3], 16);
        } else if (hex.length == 7) { // #RRGGBB
            r = parseInt(hex.substring(1, 3), 16);
            g = parseInt(hex.substring(3, 5), 16);
            b = parseInt(hex.substring(5, 7), 16);
        }
        
        // 2. Set the CSS variables
        const root = document.documentElement;
        root.style.setProperty('--color-primary-r', r);
        root.style.setProperty('--color-primary-g', g);
        root.style.setProperty('--color-primary-b', b);
        
        // 3. Update the text display
        colorValueDisplay.textContent = `rgb(${r}, ${g}, ${b})`;

        // 4. Save the hex code
        localStorage.setItem('dashboardAccent', hex);
    }
    
    function setLayout(layout) {
        if (layout === 'wide') {
            mainContainer.classList.remove('layout-compact');
            mainContainer.classList.add('layout-wide');
            layoutCompactBtn.classList.remove('active');
            layoutWideBtn.classList.add('active');
        } else {
            mainContainer.classList.remove('layout-wide');
            mainContainer.classList.add('layout-compact');
            layoutCompactBtn.classList.add('active');
            layoutWideBtn.classList.remove('active');
        }
        localStorage.setItem('dashboardLayout', layout);
    }

    function setAnalyticsVisibility(show) {
        const icon = '📊'; // Icon for analytics
        if (show) {
            mainContainer.classList.remove('analytics-hidden');
            toggleAnalyticsBtn.innerHTML = `<span class="icon">${icon}</span><span class="text">Hide Analytics</span>`;
            localStorage.setItem('analyticsHidden', 'false');
        } else {
            mainContainer.classList.add('analytics-hidden');
            toggleAnalyticsBtn.innerHTML = `<span class="icon">${icon}</span><span class="text">Show Analytics</span>`;
            localStorage.setItem('analyticsHidden', 'true');
        }
    }
    
    function setSidebarCollapsed(collapsed) {
        if (collapsed) {
            mainContainer.classList.add('sidebar-collapsed');
            localStorage.setItem('sidebarCollapsed', 'true');
        } else {
            mainContainer.classList.remove('sidebar-collapsed');
            localStorage.setItem('sidebarCollapsed', 'false');
        }
    }

    // ===== 3. PAGE NAVIGATION =====
    sidebarLinks.forEach(link => {
        if(link.id === 'btn-toggle-analytics') return; // Skip the toggle button

        link.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = link.getAttribute('href'); // e.g., "#home"
            sidebarLinks.forEach(lnk => lnk.classList.remove('active'));
            link.classList.add('active');
            pageContents.forEach(page => {
                page.style.display = (page.id === targetId.substring(1)) ? 'block' : 'none';
            });
        });
    });
    document.querySelector('#home').style.display = 'block'; // Show Home on load


    // ===== 4. HOME TILE EDITING =====
    editTilesBtn.addEventListener('click', () => {
        isEditingTiles = !isEditingTiles;
        if (isEditingTiles) {
            editTilesBtn.textContent = 'Save Names';
            editTilesBtn.classList.add('btn-success'); // Make button green
            editableTitles.forEach(titleEl => {
                const inputEl = titleEl.nextElementSibling;
                inputEl.value = titleEl.textContent;
                titleEl.style.display = 'none';
                inputEl.style.display = 'block';
            });
        } else {
            editTilesBtn.textContent = 'Rename Tiles';
            editTilesBtn.classList.remove('btn-success');
            editableTitles.forEach(titleEl => {
                const inputEl = titleEl.nextElementSibling;
                const newName = inputEl.value;
                const tileId = titleEl.dataset.tileId;
                
                titleEl.textContent = newName;
                localStorage.setItem(`tileName-${tileId}`, newName); // Save to local storage
                
                titleEl.style.display = 'block';
                inputEl.style.display = 'none';
            });
        }
    });

    
    // ===== 5. CHART.JS (REAL-TIME & HISTORY) =====
    
    function createRealTimeCharts() {
        const chartTextColor = getComputedStyle(document.body).getPropertyValue('--color-text-light');
        const chartOptions = (title) => ({
            responsive: true, maintainAspectRatio: false,
            scales: { 
                x: { type: 'time', time: { unit: 'minute' }, grid: { display: false }, ticks: { color: chartTextColor } },
                y: { beginAtZero: true, ticks: { color: chartTextColor } } 
            },
            plugins: { legend: { display: false } }
        });
        
        realTimeCharts.battery = new Chart(document.getElementById('batteryChart').getContext('2d'), {
            type: 'line',
            data: { datasets: [{ label: 'Battery SoC (%)', data: [], borderColor: 'var(--color-primary)', tension: 0.1, pointRadius: 0 }]},
            options: chartOptions('Battery SoC (%)')
        });
        realTimeCharts.lowLoad = new Chart(document.getElementById('lowLoadChart').getContext('2d'), {
            type: 'line',
            data: { datasets: [{ label: 'Low Load (W)', data: [], borderColor: 'var(--color-primary)', tension: 0.1, pointRadius: 0 }]},
            options: chartOptions('Low Load (W)')
        });
        realTimeCharts.medLoad = new Chart(document.getElementById('medLoadChart').getContext('2d'), {
            type: 'line',
            data: { datasets: [{ label: 'Medium Load (W)', data: [], borderColor: 'var(--color-primary)', tension: 0.1, pointRadius: 0 }]},
            options: chartOptions('Medium Load (W)')
        });
        realTimeCharts.highLoad = new Chart(document.getElementById('highLoadChart').getContext('2d'), {
            type: 'line',
            data: { datasets: [{ label: 'High Load (W)', data: [], borderColor: 'var(--color-primary)', tension: 0.1, pointRadius: 0 }]},
            options: chartOptions('High Load (W)')
        });
    }
    
    function addDataToChart(chart, dataPoint) {
        if (!chart) return; // Safety check
        chart.data.datasets[0].data.push(dataPoint);
        if(chart.data.datasets[0].data.length > MAX_CHART_POINTS) {
            chart.data.datasets[0].data.shift(); // Remove oldest point
        }
        // Dynamically update chart border color if user changes accent
        chart.data.datasets[0].borderColor = getComputedStyle(document.documentElement).getPropertyValue('--color-primary');
        chart.update('none'); // Update without animation
    }

    // --- History Modal & Graph Logic ---
    historyGraphButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const historyId = btn.dataset.id;
            historyModalTitle.textContent = `${historyId.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} History`;
            
            // ** DUMMY DATA **
            // In a real app, you would fetch this from your database
            const dummyHistoryData = {
                labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
                data: [Math.random()*10, Math.random()*10, Math.random()*10, Math.random()*10, Math.random()*10, Math.random()*10, Math.random()*10]
            };
            
            if (historyChartInstance) {
                historyChartInstance.destroy(); // Destroy old chart
            }
            
            historyChartInstance = new Chart(historyChartCanvas.getContext('2d'), {
                type: 'bar',
                data: {
                    labels: dummyHistoryData.labels,
                    datasets: [{
                        label: 'Total (kWh)',
                        data: dummyHistoryData.data,
                        backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--color-primary')
                    }]
                },
                options: { responsive: true, maintainAspectRatio: false }
            });
            
            historyModalBackdrop.style.display = 'flex';
        });
    });

    historyModalCloseBtn.addEventListener('click', () => {
        historyModalBackdrop.style.display = 'none';
        if (historyChartInstance) {
            historyChartInstance.destroy();
            historyChartInstance = null;
        }
    });

    // ===== 6. MQTT CONNECTION & LOGIC =====
    
    connectBtn.addEventListener('click', () => {
        const brokerUrl = brokerUrlInput.value;
        const options = {
            clientId: `webapp_${Math.random().toString(16).substr(2, 8)}`,
            username: usernameInput.value,
            password: passwordInput.value,
            clean: true,
            connectTimeout: 4000
        };

        statusBadge.textContent = 'Connecting...';
        statusBadge.className = 'status-badge connecting';
        
        client = mqtt.connect(brokerUrl, options);

        client.on('connect', () => {
            console.log('Connected to MQTT broker!');
            statusBadge.textContent = 'Connected';
            statusBadge.className = 'status-badge connected';
            const namespace = namespaceInput.value;
            const deviceId = deviceIdInput.value;
            
            // This is the topic we EXPECT to receive data on
            const statusTopic = `${namespace}/${deviceId}/status`;
            
            client.subscribe(statusTopic, (err) => {
                if(err) console.error("Subscribe error:", err);
                else console.log(`Subscribed to: ${statusTopic}`);
            });
        });

        client.on('error', (err) => {
            console.error('Connection error:', err);
            statusBadge.textContent = 'Error';
            statusBadge.className = 'status-badge disconnected';
            if (client) client.end();
        });

        client.on('reconnect', () => {
            statusBadge.textContent = 'Reconnecting...';
            statusBadge.className = 'status-badge connecting';
        });

        client.on('message', (topic, message) => {
            // *** THIS IS THE NEW DEBUGGING LINE ***
            console.log(`NEW MESSAGE ARRIVED on topic: ${topic}`);

            handleMqttMessage(topic, message.toString());
        });
    });

    disconnectBtn.addEventListener('click', () => {
        if (client) {
            client.end();
            console.log('Disconnected from MQTT broker.');
            statusBadge.textContent = 'Disconnected';
            statusBadge.className = 'status-badge disconnected';
        }
    });

    // --- Handle Incoming Data ---
    function handleMqttMessage(topic, message) {
        
        // This is our one and only check.
        // Does the topic the message arrived on match what we expect?
        const expectedTopic = `${namespaceInput.value}/${deviceIdInput.value}/status`;
        
        if (topic !== expectedTopic) {
             console.warn(`Ignoring message from unexpected topic: ${topic}`);
             return; // Stop. Do not process this message.
        }

        try {
            const data = JSON.parse(message);
            const now = Date.now();
            
            // --- Update Home Page ---
            updateElement('home-solar-power', data.solar?.power);
            updateElement('home-solar-volt', data.solar?.voltage);
            updateElement('home-thermal-power', data.thermal?.power);
            updateElement('home-thermal-volt', data.thermal?.voltage);
            updateElement('home-batt-power', data.battery?.power);
            updateElement('home-batt-soc', data.battery?.soc);
            updateElement('home-load-low', data.loads?.low?.state);
            updateElement('home-load-med', data.loads?.med?.state);
            updateElement('home-load-high', data.loads?.high?.state);

            // --- Update Control Panel ---
            updateElement('cp-total-sources', data.summary?.totalSources);
            updateElement('cp-total-loads', data.summary?.totalLoads);
            updateElement('cp-balance', data.summary?.balance);
            updateElement('cp-mode', data.summary?.mode);
            updateElement('cp-solar-power', data.solar?.power);
            updateElement('cp-solar-volt', data.solar?.voltage);
            updateElement('cp-solar-curr', data.solar?.current);
            updateElement('cp-thermal-power', data.thermal?.power);
            updateElement('cp-thermal-volt', data.thermal?.voltage);
            updateElement('cp-thermal-curr', data.thermal?.current);
            updateElement('cp-batt-power', data.battery?.power);
            updateElement('cp-batt-volt', data.battery?.voltage);
            updateElement('cp-batt-curr', data.battery?.current);
            updateElement('cp-batt-soc', data.battery?.soc);
            updateElement('cp-load-low-power', data.loads?.low?.power);
            updateElement('cp-load-low-status', data.loads?.low?.state);
            updateElement('cp-load-med-power', data.loads?.med?.power);
            updateElement('cp-load-med-status', data.loads?.med?.state);
            updateElement('cp-load-high-power', data.loads?.high?.power);
            updateElement('cp-load-high-status', data.loads?.high?.state);

            // --- Update Analytics Panel & Charts ---
            addDataToChart(realTimeCharts.battery, { x: now, y: data.battery?.soc });
            addDataToChart(realTimeCharts.lowLoad, { x: now, y: data.loads?.low?.power });
            addDataToChart(realTimeCharts.medLoad, { x: now, y: data.loads?.med?.power });
            addDataToChart(realTimeCharts.highLoad, { x: now, y: data.loads?.high?.power });

        } catch (e) {
            console.error('Failed to parse MQTT message (see raw message below):', e);
            console.log('Received raw message:', message);
        }
    }

    // Helper to safely update text content
    function updateElement(id, value) {
        const el = document.getElementById(id);
        if (el && value !== undefined && value !== null) {
            el.textContent = value;
        }
    }
    
    // --- Handle Outgoing Commands ---
    function publishCommand(topic, message) {
        if (client && client.connected) {
            const namespace = namespaceInput.value;
            const deviceId = deviceIdInput.value;
            const fullTopic = `${namespace}/${deviceId}/${topic}`;
            
            client.publish(fullTopic, message, (err) => {
                if(err) console.error('Publish error:', err);
                else console.log(`Published to ${fullTopic}: ${message}`);
            });
        } else {
            console.warn('Cannot publish, MQTT client not connected.');
        }
    }

    // --- Wire Up Command Buttons ---
    loadToggleButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const load = btn.dataset.load; // 'low', 'med', or 'high'
            const cmd = btn.dataset.cmd; // 'on' or 'off'
            publishCommand(`loads/${load}/set`, cmd.toUpperCase());
        });
    });

    modeButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const mode = btn.dataset.mode; // 'normal', 'eco', 'boost'
            publishCommand('mode/set', mode.toUpperCase());
        });
    });
    

    // ===== 7. START APPLICATION =====
    loadSettings();
    createRealTimeCharts();
    
});