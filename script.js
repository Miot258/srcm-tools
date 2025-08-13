// 全局变量
let customers = [];
let currentEditingId = null;
let currentFollowUpCustomer = null;
let currentStatusFilter = '';

// 初始化 localForage
localforage.config({
    name: 'RentalCRM',
    storeName: 'customers'
});

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', function() {
    loadCustomers();
    setupEventListeners();
    initDemoData();
});

// 设置事件监听器
function setupEventListeners() {
    // 模态框点击外部关闭
    document.getElementById('addCustomerModal').addEventListener('click', function(e) {
        if (e.target === this) {
            closeAddCustomerModal();
        }
    });
    
    document.getElementById('followUpModal').addEventListener('click', function(e) {
        if (e.target === this) {
            closeFollowUpModal();
        }
    });
    
    // ESC键关闭模态框
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            closeAddCustomerModal();
            closeFollowUpModal();
            hideStatusDropdown();
            hideMoreOptionsMenu();
        }
    });
    
    // 点击其他地方关闭下拉菜单
    document.addEventListener('click', function(e) {
        if (!e.target.closest('.filter-tab') && !e.target.closest('#statusDropdown')) {
            hideStatusDropdown();
        }
        if (!e.target.closest('.header-btn') && !e.target.closest('#moreOptionsMenu')) {
            hideMoreOptionsMenu();
        }
    });
}

// 从 IndexedDB 加载客户数据
async function loadCustomers() {
    try {
        const data = await localforage.getItem('rental_customers');
        customers = data || [];
        renderCustomers();
        updateStats();
    } catch (error) {
        console.error('加载客户数据失败:', error);
        customers = [];
        renderCustomers();
        updateStats();
    }
}

// 保存客户数据到 IndexedDB
async function saveCustomers() {
    try {
        await localforage.setItem('rental_customers', customers);
    } catch (error) {
        console.error('保存客户数据失败:', error);
        showMessage('保存数据失败，请检查浏览器存储权限', 'error');
    }
}

// 生成唯一ID
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// 格式化日期
function formatDate(date) {
    return new Date(date).toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    });
}

// 格式化时间
function formatDateTime(date) {
    return new Date(date).toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// 获取客户姓名首字母
function getInitials(name) {
    return name.charAt(0).toUpperCase();
}

// 更新统计数据
function updateStats() {
    const totalCount = customers.length;
    const activeCount = customers.filter(c => c.status === '跟进中').length;
    const completedCount = customers.filter(c => c.status === '已租').length;
    
    document.getElementById('totalCount').textContent = totalCount;
    document.getElementById('activeCount').textContent = activeCount;
    document.getElementById('completedCount').textContent = completedCount;
}

// 打开新增客户模态框
function openAddCustomerModal() {
    currentEditingId = null;
    document.getElementById('modalTitle').textContent = '新增客户';
    document.getElementById('customerForm').reset();
    document.getElementById('addressTags').innerHTML = '';
    document.getElementById('addCustomerModal').style.display = 'block';
    document.body.style.overflow = 'hidden';
}

// 关闭新增客户模态框
function closeAddCustomerModal() {
    document.getElementById('addCustomerModal').style.display = 'none';
    document.body.style.overflow = 'auto';
}

// 提交客户表单
async function submitCustomerForm() {
    const formData = {
        name: document.getElementById('customerName').value.trim(),
        phone: document.getElementById('customerPhone').value.trim(),
        addresses: getAddressTags(),
        budget: document.getElementById('budget').value.trim(),
        status: document.getElementById('status').value,
        remark: document.getElementById('remark').value.trim(),
        viewCount: 0,
        followUpHistory: []
    };
    
    if (!formData.name || !formData.phone) {
        showMessage('请填写客户姓名和联系电话', 'error');
        return;
    }
    
    // 检查电话号码是否已存在
    const existingCustomer = customers.find(c => c.phone === formData.phone && c.id !== currentEditingId);
    if (existingCustomer) {
        showMessage('该电话号码已存在', 'error');
        return;
    }
    
    if (currentEditingId) {
        // 编辑现有客户
        const index = customers.findIndex(c => c.id === currentEditingId);
        if (index !== -1) {
            const originalViewCount = customers[index].viewCount;
            const originalHistory = customers[index].followUpHistory;
            customers[index] = {
                ...customers[index],
                ...formData,
                viewCount: originalViewCount,
                followUpHistory: originalHistory,
                updatedAt: new Date().toISOString()
            };
        }
    } else {
        // 新增客户
        const newCustomer = {
            id: generateId(),
            ...formData,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        customers.unshift(newCustomer);
    }
    
    await saveCustomers();
    renderCustomers();
    updateStats();
    closeAddCustomerModal();
    
    showMessage(currentEditingId ? '客户信息更新成功' : '客户添加成功');
}

// 处理地址输入
function handleAddressInput(event) {
    if (event.key === 'Enter') {
        event.preventDefault();
        const input = event.target;
        const address = input.value.trim();
        
        if (address) {
            addAddressTag(address);
            input.value = '';
        }
    }
}

// 添加地址标签
function addAddressTag(address) {
    const container = document.getElementById('addressTags');
    const existingTags = Array.from(container.children).map(tag => tag.textContent.replace('×', '').trim());
    
    if (!existingTags.includes(address)) {
        const tag = document.createElement('div');
        tag.className = 'tag';
        tag.innerHTML = `
            ${address}
            <button type="button" class="tag-remove" onclick="removeAddressTag(this)">×</button>
        `;
        container.appendChild(tag);
    }
}

// 移除地址标签
function removeAddressTag(button) {
    button.parentElement.remove();
}

// 获取地址标签
function getAddressTags() {
    const tags = document.querySelectorAll('#addressTags .tag');
    return Array.from(tags).map(tag => tag.textContent.replace('×', '').trim());
}

// 渲染客户列表
function renderCustomers() {
    const customerList = document.getElementById('customerList');
    const emptyState = document.getElementById('emptyState');
    
    // 应用筛选
    let filteredCustomers = [...customers];
    
    // 搜索筛选
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    if (searchTerm) {
        filteredCustomers = filteredCustomers.filter(customer => {
            return customer.name.toLowerCase().includes(searchTerm) ||
                   customer.phone.includes(searchTerm) ||
                   customer.addresses.some(addr => addr.toLowerCase().includes(searchTerm)) ||
                   (customer.remark && customer.remark.toLowerCase().includes(searchTerm));
        });
    }
    
    // 状态筛选
    if (currentStatusFilter) {
        filteredCustomers = filteredCustomers.filter(customer => customer.status === currentStatusFilter);
    }
    
    // 按更新时间排序
    filteredCustomers.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    
    if (filteredCustomers.length === 0) {
        customerList.innerHTML = '';
        emptyState.style.display = 'block';
        return;
    }
    
    emptyState.style.display = 'none';
    
    customerList.innerHTML = filteredCustomers.map(customer => `
        <div class="customer-card">
            <div class="card-header">
                <div class="customer-avatar">
                    ${getInitials(customer.name)}
                </div>
                <div class="card-content">
                    <div class="customer-name">${customer.name}</div>
                    <div class="customer-phone">
                        <i class="fas fa-phone"></i>
                        <a href="tel:${customer.phone}" class="phone-link" onclick="handlePhoneCall(event, '${customer.phone}')">${customer.phone}</a>
                        <button class="copy-phone-btn" onclick="copyPhoneNumber(event, '${customer.phone}')" title="复制电话号码">
                            <i class="fas fa-copy"></i>
                        </button>
                    </div>
                </div>
                <div class="status-badge status-${customer.status}">
                    ${customer.status}
                </div>
            </div>
            <div class="card-details">
                ${customer.addresses.length > 0 ? `
                    <div class="detail-row">
                        <i class="fas fa-map-marker-alt"></i>
                        <div class="address-tags">
                            ${customer.addresses.map(addr => `<span class="address-tag">${addr}</span>`).join('')}
                        </div>
                    </div>
                ` : ''}
                ${customer.budget ? `
                    <div class="detail-row">
                        <i class="fas fa-dollar-sign"></i>
                        ${customer.budget}
                    </div>
                ` : ''}
                <div class="detail-row">
                    <i class="fas fa-calendar"></i>
                    ${formatDate(customer.createdAt)}
                </div>
                <div class="detail-row">
                    <i class="fas fa-eye"></i>
                    带看 ${customer.viewCount || 0} 次
                </div>
            </div>
            <div class="card-actions">
                <button class="action-btn btn-follow" onclick="openFollowUpModal('${customer.id}')">
                    <i class="fas fa-clipboard-list"></i>
                    跟进
                </button>
                <button class="action-btn btn-edit" onclick="editCustomer('${customer.id}')">
                    <i class="fas fa-edit"></i>
                    编辑
                </button>
                <button class="action-btn btn-delete" onclick="deleteCustomer('${customer.id}')">
                    <i class="fas fa-trash"></i>
                    删除
                </button>
            </div>
        </div>
    `).join('');
}

// 编辑客户
function editCustomer(customerId) {
    const customer = customers.find(c => c.id === customerId);
    if (!customer) return;
    
    currentEditingId = customerId;
    document.getElementById('modalTitle').textContent = '编辑客户';
    
    // 填充表单
    document.getElementById('customerName').value = customer.name;
    document.getElementById('customerPhone').value = customer.phone;
    document.getElementById('budget').value = customer.budget || '';
    document.getElementById('status').value = customer.status;
    document.getElementById('remark').value = customer.remark || '';
    
    // 填充地址标签
    const addressContainer = document.getElementById('addressTags');
    addressContainer.innerHTML = '';
    customer.addresses.forEach(address => {
        addAddressTag(address);
    });
    
    document.getElementById('addCustomerModal').style.display = 'block';
    document.body.style.overflow = 'hidden';
}

// 全局变量存储要删除的客户ID
let customerToDelete = null;

// 删除客户（显示确认弹窗）
function deleteCustomer(id) {
    customerToDelete = id;
    document.getElementById('deleteConfirmModal').style.display = 'block';
    document.body.style.overflow = 'hidden';
}

// 关闭删除确认弹窗
function closeDeleteConfirm() {
    document.getElementById('deleteConfirmModal').style.display = 'none';
    document.body.style.overflow = 'auto';
    customerToDelete = null;
}

// 确认删除客户
async function confirmDeleteCustomer() {
    if (customerToDelete) {
        const index = customers.findIndex(c => c.id === customerToDelete);
        if (index !== -1) {
            customers.splice(index, 1);
            await saveCustomers();
            renderCustomers();
            showMessage('客户删除成功', 'success');
        }
    }
    closeDeleteConfirm();
}

// 打开跟进记录模态框
function openFollowUpModal(customerId) {
    const customer = customers.find(c => c.id === customerId);
    if (!customer) return;
    
    currentFollowUpCustomer = customer;
    
    document.getElementById('followUpCustomerName').textContent = customer.name;
    document.getElementById('viewCount').textContent = customer.viewCount || 0;
    
    renderFollowUpHistory(customer);
    
    document.getElementById('followUpModal').style.display = 'block';
    document.body.style.overflow = 'hidden';
}

// 关闭跟进记录模态框
function closeFollowUpModal() {
    document.getElementById('followUpModal').style.display = 'none';
    document.body.style.overflow = 'auto';
    currentFollowUpCustomer = null;
}

// 渲染跟进历史
function renderFollowUpHistory(customer) {
    const historyContainer = document.getElementById('followUpHistory');
    const history = customer.followUpHistory || [];
    
    if (history.length === 0) {
        historyContainer.innerHTML = '<p style="text-align: center; color: #999; padding: 20px;">暂无跟进记录</p>';
        return;
    }
    
    historyContainer.innerHTML = history.map(record => `
        <div class="history-item">
            <div class="time">${formatDateTime(record.time)}</div>
            <div class="content">${record.content}</div>
        </div>
    `).join('');
}

// 添加带看记录
async function addViewRecord() {
    if (!currentFollowUpCustomer) return;
    
    const customer = customers.find(c => c.id === currentFollowUpCustomer.id);
    if (!customer) return;
    
    // 增加带看次数
    customer.viewCount = (customer.viewCount || 0) + 1;
    customer.updatedAt = new Date().toISOString();
    
    // 添加跟进记录
    if (!customer.followUpHistory) {
        customer.followUpHistory = [];
    }
    
    customer.followUpHistory.unshift({
        time: new Date().toISOString(),
        content: `第 ${customer.viewCount} 次带看`,
        type: 'view'
    });
    
    await saveCustomers();
    
    // 更新模态框显示
    document.getElementById('viewCount').textContent = customer.viewCount;
    renderFollowUpHistory(customer);
    
    // 更新列表显示
    renderCustomers();
    updateStats();
    
    showMessage('带看记录添加成功');
}

// 筛选客户
function filterCustomers() {
    renderCustomers();
}

// 设置状态筛选
function setStatusFilter(status) {
    currentStatusFilter = status;
    
    // 更新筛选标签显示
    const statusTab = document.querySelector('.filter-tab[data-status]');
    if (statusTab) {
        const label = statusTab.querySelector('.tab-label');
        label.textContent = status || '状态';
        
        // 更新激活状态
        if (status) {
            statusTab.classList.add('active');
        } else {
            statusTab.classList.remove('active');
        }
    }
    
    // 更新下拉菜单项的激活状态
    const dropdownItems = document.querySelectorAll('#statusDropdown .dropdown-item');
    dropdownItems.forEach(item => {
        item.classList.remove('active');
        const itemText = item.textContent.trim();
        if ((status === '' && itemText === '全部状态') || 
            (status !== '' && itemText === status)) {
            item.classList.add('active');
        }
    });
    
    // 隐藏下拉菜单
    hideStatusDropdown();
    
    renderCustomers();
}

// 显示状态筛选下拉菜单
function showStatusDropdown() {
    const dropdown = document.getElementById('statusDropdown');
    const statusTab = document.querySelector('.filter-tab[data-status]');
    
    if (dropdown && statusTab) {
        const rect = statusTab.getBoundingClientRect();
        dropdown.style.position = 'fixed';
        dropdown.style.top = rect.bottom + 'px';
        dropdown.style.left = rect.left + 'px';
        dropdown.style.width = rect.width + 'px';
        dropdown.style.display = 'block';
    }
}

// 隐藏状态筛选下拉菜单
function hideStatusDropdown() {
    document.getElementById('statusDropdown').style.display = 'none';
}

// 切换状态筛选下拉菜单
function toggleStatusDropdown() {
    const dropdown = document.getElementById('statusDropdown');
    if (dropdown.style.display === 'block') {
        hideStatusDropdown();
    } else {
        showStatusDropdown();
    }
}

// 显示更多操作菜单
function showMoreOptions() {
    const menu = document.getElementById('moreOptionsMenu');
    menu.style.display = 'block';
}

// 隐藏更多操作菜单
function hideMoreOptionsMenu() {
    document.getElementById('moreOptionsMenu').style.display = 'none';
}

// 切换类型筛选
function toggleTypeFilter() {
    showMessage('类型筛选功能开发中', 'error');
}

// 切换优先级筛选
function togglePriorityFilter() {
    showMessage('紧急程度筛选功能开发中', 'error');
}


// 清空所有数据
async function clearAllData() {
    if (confirm('确定要清空所有客户数据吗？此操作不可恢复！')) {
        customers = [];
        await saveCustomers();
        renderCustomers();
        updateStats();
        hideMoreOptionsMenu();
        showMessage('所有数据已清空');
    }
}

// 导入数据
function importData() {
    document.getElementById('fileInput').click();
    hideMoreOptionsMenu();
}

// 处理文件导入
function handleFileImport(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = async function(e) {
        try {
            const importedData = JSON.parse(e.target.result);
            if (Array.isArray(importedData)) {
                customers = importedData;
                await saveCustomers();
                renderCustomers();
                updateStats();
                showMessage(`成功导入 ${importedData.length} 条客户数据`);
            } else {
                showMessage('导入文件格式错误', 'error');
            }
        } catch (error) {
            showMessage('导入文件解析失败', 'error');
        }
    };
    reader.readAsText(file);
    
    // 清空文件输入
    event.target.value = '';
}

// 显示关于信息
function showAbout() {
    hideMoreOptionsMenu();
    showMessage('租房中介客户跟踪系统 v1.0 - 纯前端实现');
}

// 导出Excel
function exportToExcel() {
    if (customers.length === 0) {
        showMessage('暂无数据可导出', 'error');
        return;
    }
    
    // 准备导出数据
    const exportData = customers.map(customer => ({
        '客户姓名': customer.name,
        '联系电话': customer.phone,
        '意向地址': customer.addresses.join('; '),
        '预算范围': customer.budget || '',
        '客户状态': customer.status,
        '带看次数': customer.viewCount || 0,
        '备注信息': customer.remark || '',
        '创建时间': formatDateTime(customer.createdAt),
        '更新时间': formatDateTime(customer.updatedAt)
    }));
    
    // 创建工作簿
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(exportData);
    
    // 设置列宽
    const colWidths = [
        { wch: 12 }, // 客户姓名
        { wch: 15 }, // 联系电话
        { wch: 30 }, // 意向地址
        { wch: 15 }, // 预算范围
        { wch: 10 }, // 客户状态
        { wch: 10 }, // 带看次数
        { wch: 30 }, // 备注信息
        { wch: 20 }, // 创建时间
        { wch: 20 }  // 更新时间
    ];
    ws['!cols'] = colWidths;
    
    XLSX.utils.book_append_sheet(wb, ws, '客户数据');
    
    // 生成文件名
    const fileName = `租房客户数据_${new Date().toLocaleDateString('zh-CN').replace(/\//g, '-')}.xlsx`;
    
    // 下载文件
    XLSX.writeFile(wb, fileName);
    
    showMessage('Excel文件导出成功');
}

// 显示消息提示
function showMessage(message, type = 'success') {
    // 创建消息元素
    const messageEl = document.createElement('div');
    messageEl.className = `message message-${type}`;
    messageEl.textContent = message;
    messageEl.style.animation = 'slideInDown 0.3s ease';
    
    document.body.appendChild(messageEl);
    
    // 3秒后自动移除
    setTimeout(() => {
        messageEl.style.animation = 'slideOutUp 0.3s ease';
        setTimeout(() => {
            if (messageEl.parentNode) {
                messageEl.parentNode.removeChild(messageEl);
            }
        }, 300);
    }, 3000);
}

// 复制电话号码按钮功能
function copyPhoneNumber(event, phoneNumber) {
    event.preventDefault();
    event.stopPropagation();
    
    copyToClipboard(phoneNumber);
    showMessage(`电话号码已复制：${phoneNumber}`, 'success');
}

// 处理电话拨打功能
function handlePhoneCall(event, phoneNumber) {
    // 检查是否为移动设备
    const isMobile = /Mobile|Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    
    if (!isMobile) {
        // 桌面端提示并复制到剪贴板
        event.preventDefault();
        copyToClipboard(phoneNumber);
        showMessage(`电话号码已复制：${phoneNumber}`, 'success');
        return false;
    }
    
    // 移动端显示拨号提示
    showMessage('正在打开拨号界面...', 'success');
    
    // 检查tel协议支持（延迟检查）
    setTimeout(() => {
        if (document.visibilityState === 'visible') {
            // 如果页面仍然可见，可能tel协议不支持
            showMessage('如果拨号界面未打开，请手动拨打：' + phoneNumber, 'error');
        }
    }, 2000);
    
    return true;
}

// 复制到剪贴板功能
function copyToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
        // 现代浏览器
        navigator.clipboard.writeText(text).catch(() => {
            fallbackCopyTextToClipboard(text);
        });
    } else {
        // 兼容旧浏览器
        fallbackCopyTextToClipboard(text);
    }
}

// 兼容性复制方法
function fallbackCopyTextToClipboard(text) {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.position = "fixed";
    textArea.style.left = "-999999px";
    textArea.style.top = "-999999px";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    
    try {
        document.execCommand('copy');
    } catch (err) {
        console.error('复制失败:', err);
    }
    
    document.body.removeChild(textArea);
}

// 初始化演示数据
async function initDemoData() {
    const existingData = await localforage.getItem('rental_customers');
    if (!existingData || existingData.length === 0) {
        const demoCustomers = [
            {
                id: generateId(),
                name: '张三',
                phone: '13800138001',
                addresses: ['朝阳区', '海淀区'],
                budget: '4000-6000元/月',
                status: '意向',
                remark: '希望找两居室，交通便利',
                viewCount: 2,
                followUpHistory: [
                    {
                        time: new Date(Date.now() - 86400000).toISOString(),
                        content: '第 2 次带看',
                        type: 'view'
                    },
                    {
                        time: new Date(Date.now() - 172800000).toISOString(),
                        content: '第 1 次带看',
                        type: 'view'
                    }
                ],
                createdAt: new Date(Date.now() - 259200000).toISOString(),
                updatedAt: new Date(Date.now() - 86400000).toISOString()
            },
            {
                id: generateId(),
                name: '李四',
                phone: '13800138002',
                addresses: ['西城区'],
                budget: '3000-4000元/月',
                status: '跟进中',
                remark: '单身公寓即可，靠近地铁',
                viewCount: 1,
                followUpHistory: [
                    {
                        time: new Date(Date.now() - 43200000).toISOString(),
                        content: '第 1 次带看',
                        type: 'view'
                    }
                ],
                createdAt: new Date(Date.now() - 172800000).toISOString(),
                updatedAt: new Date(Date.now() - 43200000).toISOString()
            },
            {
                id: generateId(),
                name: '王五',
                phone: '13800138003',
                addresses: ['东城区', '丰台区'],
                budget: '5000-8000元/月',
                status: '已租',
                remark: '已成功租到心仪房源',
                viewCount: 3,
                followUpHistory: [
                    {
                        time: new Date(Date.now() - 21600000).toISOString(),
                        content: '状态变更为：已租',
                        type: 'status'
                    },
                    {
                        time: new Date(Date.now() - 64800000).toISOString(),
                        content: '第 3 次带看',
                        type: 'view'
                    }
                ],
                createdAt: new Date(Date.now() - 345600000).toISOString(),
                updatedAt: new Date(Date.now() - 21600000).toISOString()
            },
            {
                id: generateId(),
                name: '赵六',
                phone: '13800138004',
                addresses: ['昌平区'],
                budget: '2500-3500元/月',
                status: '合作',
                remark: '长期合作客户，推荐房源较多',
                viewCount: 5,
                followUpHistory: [
                    {
                        time: new Date(Date.now() - 10800000).toISOString(),
                        content: '状态变更为：合作',
                        type: 'status'
                    },
                    {
                        time: new Date(Date.now() - 32400000).toISOString(),
                        content: '第 5 次带看',
                        type: 'view'
                    }
                ],
                createdAt: new Date(Date.now() - 432000000).toISOString(),
                updatedAt: new Date(Date.now() - 10800000).toISOString()
            }
        ];
        
        customers = demoCustomers;
        await saveCustomers();
        renderCustomers();
        updateStats();
    }
}