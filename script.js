class EmployeeManager {
    constructor() {
        this.employees = JSON.parse(localStorage.getItem('employees')) || [];
        this.currentTheme = localStorage.getItem('theme') || 'light';
        this.init();
    }

    init() {
        document.body.setAttribute('data-theme', this.currentTheme);
        this.bindEvents();
        this.renderStats();
        this.renderEmployees();
    }

    bindEvents() {
        document.getElementById('loginForm').addEventListener('submit', (e) => this.handleLogin(e));
        document.getElementById('logoutBtn').addEventListener('click', () => this.logout());

        document.getElementById('employeeForm').addEventListener('submit', (e) => this.handleSubmit(e));
        document.getElementById('cancelBtn').addEventListener('click', () => this.cancelEdit());

        document.getElementById('searchInput').addEventListener('input', (e) => this.searchEmployees(e.target.value));
        document.getElementById('deptFilter').addEventListener('change', (e) => this.filterByDept(e.target.value));

        document.getElementById('csvFile').addEventListener('change', (e) => this.handleCsvSelect(e));
        document.getElementById('uploadBtn').addEventListener('click', () => this.uploadCsv());
    }

    handleLogin(e) {
        e.preventDefault();
        const password = document.getElementById('password').value;
        if (password === 'admin') {
            document.getElementById('loginSection').classList.remove('active');
            document.getElementById('dashboardSection').classList.add('active');
        } else {
            alert('Invalid password!');
        }
    }

    logout() {
        document.getElementById('dashboardSection').classList.remove('active');
        document.getElementById('loginSection').classList.add('active');
        document.getElementById('employeeForm').reset();
        document.getElementById('password').value = '';
    }

    handleSubmit(e) {
        e.preventDefault();
        if (!this.validateForm()) return;

        const employee = {
            id: Date.now().toString(),
            name: document.getElementById('name').value.trim(),
            email: document.getElementById('email').value.trim(),
            phone: document.getElementById('phone').value.trim(),
            department: document.getElementById('department').value || '',
            manager: document.getElementById('manager').value.trim()
        };

        this.applyRelationshipMapping(employee);

        if (document.getElementById('editId').value) {
            const id = document.getElementById('editId').value;
            const index = this.employees.findIndex(emp => emp.id === id);
            this.employees[index] = { ...this.employees[index], ...employee };
            alert('Employee updated!');
        } else {
            this.employees.unshift(employee);
            alert('Employee added!');
        }

        this.saveData();
        this.resetForm();
        this.renderEmployees();
        this.renderStats();
    }

    validateForm() {
        const name = document.getElementById('name').value.trim();
        const email = document.getElementById('email').value.trim();

        if (!name) { alert('Name required'); return false; }
        if (!email || !email.includes('@')) { alert('Valid email required'); return false; }
        if (this.employees.find(emp => emp.email === email && emp.id !== document.getElementById('editId').value)) {
            alert('Email already exists'); return false;
        }
        return true;
    }

    applyRelationshipMapping(employee) {
        if (employee.manager) {
            const manager = this.employees.find(emp => emp.name.toLowerCase() === employee.manager.toLowerCase());
            if (manager) {
                employee.managerLinked = manager.id;
                employee.manager = manager.name;
            }
        }
    }

    addSampleEmployee() {
        const sample = {
            id: Date.now().toString(),
            name: `Sample Employee ${this.employees.length + 1}`,
            email: `sample${this.employees.length + 1}@company.com`,
            phone: '',
            department: 'IT',
            manager: ''
        };
        this.applyRelationshipMapping(sample);
        this.employees.unshift(sample);
        this.saveData();
        this.renderEmployees();
        this.renderStats();
        alert('Sample employee added');
    }

    editEmployee(id) {
        const emp = this.employees.find(e => e.id === id);
        if (emp) {
            document.getElementById('editId').value = id;
            document.getElementById('name').value = emp.name;
            document.getElementById('email').value = emp.email;
            document.getElementById('phone').value = emp.phone;
            document.getElementById('department').value = emp.department;
            document.getElementById('manager').value = emp.manager;
            document.getElementById('formTitle').textContent = 'Edit Employee';
            document.getElementById('submitBtn').textContent = 'Update Employee';
            document.getElementById('cancelBtn').style.display = 'inline-block';
            document.getElementById('name').focus();
        }
    }

    deleteEmployee(id) {
        if (confirm('Delete this employee?')) {
            this.employees = this.employees.filter(e => e.id !== id);
            this.saveData();
            this.renderEmployees();
            this.renderStats();
        }
    }

    cancelEdit() {
        this.resetForm();
    }

    resetForm() {
        document.getElementById('employeeForm').reset();
        document.getElementById('editId').value = '';
        document.getElementById('formTitle').textContent = 'Add Employee';
        document.getElementById('submitBtn').textContent = 'Add Employee';
        document.getElementById('cancelBtn').style.display = 'none';
    }

    handleCsvSelect(e) {
        const file = e.target.files[0];
        if (file) {
            document.getElementById('uploadBtn').disabled = false;
            document.getElementById('uploadBtn').textContent = `Import ${file.name}`;
        }
    }

    async uploadCsv() {
        const file = document.getElementById('csvFile').files[0];
        if (!file) return;

        const reader = new FileReader();

        if (file.name.endsWith('.csv')) {
            reader.onload = (e) => {
                const csv = e.target.result;
                const imported = this.parseCsv(csv);
                this.finalizeImport(imported);
            };
            reader.readAsText(file);
        } else {
            reader.onload = (e) => {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                const sheetData = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { raw: false });

                const imported = sheetData.map(row => {
                    const name = row['Name'] || row['name'] || row['emp_name'] || '';
                    const email = row['Email'] || row['email'] || row['emp_email'] || '';
                    if (!name || !email) return null;

                    return {
                        id: Date.now().toString() + Math.random(),
                        name: name,
                        email: email,
                        phone: row['Phone'] || row['phone'] || '',
                        department: row['Department'] || row['department'] || row['dept_name'] || '',
                        manager: row['Manager'] || row['manager'] || row['dept_mgr'] || ''
                    };
                }).filter(emp => emp !== null);

                this.finalizeImport(imported);
            };
            reader.readAsArrayBuffer(file);
        }
    }

    finalizeImport(imported) {
        imported.forEach(emp => this.applyRelationshipMapping(emp));
        this.employees.push(...imported);
        this.saveData();
        this.renderEmployees();
        this.renderStats();
        document.getElementById('csvFile').value = '';
        document.getElementById('uploadBtn').disabled = true;
        document.getElementById('uploadBtn').textContent = 'Import Data';
        alert(`Imported ${imported.length} employees`);
    }

    parseCsv(csv) {
        const lines = csv.trim().split('\n').slice(1);
        return lines.map(line => {
            const [name, email, phone, dept, manager] = line.split(',').map(s => s.trim().replace(/['"]/g, ''));
            return {
                id: Date.now().toString() + Math.random(),
                name: name || 'Unknown',
                email: email || '',
                phone: phone || '',
                department: dept || '',
                manager: manager || ''
            };
        }).filter(emp => emp.name && emp.email);
    }

    searchEmployees(query) {
        this.renderEmployees(query);
    }

    filterByDept(dept) {
        const input = document.getElementById('searchInput');
        this.renderEmployees(input.value, dept);
    }

    loadDepartments() {
        let deptSet = new Set();
        this.employees.forEach(r => {
            if (r.department) deptSet.add(r.department);
        });

        const deptSelect = document.getElementById('department');
        if (deptSelect) {
            const currentSelection = deptSelect.value;
            let selectHtml = '<option value="">Select Department</option>';
            deptSet.forEach(d => { selectHtml += `<option value="${d}">${d}</option>`; });
            deptSelect.innerHTML = selectHtml;
            if (deptSet.has(currentSelection)) deptSelect.value = currentSelection;
        }

        const filterSel = document.getElementById('deptFilter');
        if (filterSel) {
            let currentSelection = filterSel.value;
            let filterHtml = '<option value="">All Departments</option>';
            deptSet.forEach(d => { filterHtml += `<option value="${d}">${d}</option>`; });
            filterSel.innerHTML = filterHtml;
            if (deptSet.has(currentSelection)) filterSel.value = currentSelection;
        }
    }

    renderEmployees(query = '', deptFilter = '') {
        this.loadDepartments();
        let data = [...this.employees];

        if (query) {
            query = query.toLowerCase();
            data = data.filter(emp =>
                emp.name.toLowerCase().includes(query) ||
                emp.email.toLowerCase().includes(query) ||
                emp.department.toLowerCase().includes(query) ||
                emp.manager.toLowerCase().includes(query)
            );
        }

        if (deptFilter) {
            data = data.filter(emp => emp.department === deptFilter);
        }

        const tbody = document.getElementById('employeesTableBody');
        const totalCount = document.getElementById('totalCount');

        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:3rem;color:var(--text-light);">No employees found</td></tr>';
        } else {
            tbody.innerHTML = data.map(emp => `
                <tr>
                    <td><strong>${emp.name}</strong></td>
                    <td>${emp.email}</td>
                    <td>${emp.phone || '-'}</td>
                    <td>
                        <span class="badge" style="background-color: #6b7280; padding: 5px 10px;">${emp.department || 'General'}</span>
                    </td>
                    <td>${emp.manager || '-'}</td>
                    <td class="actions">
                        <button onclick="employeeManager.editEmployee('${emp.id}')" title="Edit">Edit</button>
                        <button onclick="employeeManager.deleteEmployee('${emp.id}')" title="Delete">Delete</button>
                    </td>
                </tr>
            `).join('');
        }

        totalCount.textContent = data.length;
        this.renderStats();
    }

    renderStats() {
        const stats = document.getElementById('stats');
        const total = this.employees.length;
        const depts = {};
        const managers = new Set();

        this.employees.forEach(emp => {
            if (emp.department) depts[emp.department] = (depts[emp.department] || 0) + 1;
            if (emp.manager) managers.add(emp.manager);
        });

        stats.innerHTML = `
            <div class="stat-card">
                <div class="stat-number">${total}</div>
                <div>Total Employees</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${Object.keys(depts).length}</div>
                <div>Departments</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${managers.size}</div>
                <div>Managers</div>
            </div>
            <div class="stat-card">
                <div class="stat-number">${this.employees.filter(e => e.managerLinked).length}</div>
                <div>Linked Reports</div>
            </div>
        `;
    }

    saveData() {
        localStorage.setItem('employees', JSON.stringify(this.employees));
    }
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

const employeeManager = new EmployeeManager();

if (employeeManager.employees.length === 0) {
    console.log("No data available in local storage. Awaiting user Excel or CSV upload.");
}