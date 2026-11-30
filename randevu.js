(() => {
    const STORAGE_KEY = "pati-dunyasi-appointments";
    const timeSlots = ["10:00", "11:30", "13:00", "14:30", "16:00"];
    const services = {
        cat: [
            ["brush", "Tarama & Dolaşık Açma"],
            ["bath", "Banyo & Kurutma"],
            ["trim", "Tüy Kesimi (değerlendirme sonrası)"],
            ["paws", "Pati & Tırnak Bakımı"]
        ],
        dog: [
            ["brush", "Tarama & Dolaşık Açma"],
            ["bath", "Banyo & Kurutma"],
            ["trim", "Tüy Kesimi / Irka Uygun Tıraş"],
            ["paws", "Pati & Tırnak Bakımı"]
        ]
    };

    const form = document.getElementById("appointmentForm");
    const list = document.getElementById("appointmentList");
    const status = document.getElementById("appointmentStatus");
    const petType = document.getElementById("petType");
    const serviceType = document.getElementById("serviceType");
    const dateInput = document.getElementById("appointmentDate");
    const timeInput = document.getElementById("appointmentTime");

    function showStatus(message, type) {
        status.textContent = message;
        status.className = `alert alert-${type} mt-3`;
    }

    function readAppointments() {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) return [];
        const appointments = JSON.parse(stored);
        if (!Array.isArray(appointments)) throw new Error("Randevu kayıtları okunamadı.");
        return appointments;
    }

    function getLocalDateString(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    function setMinimumDate() {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        dateInput.min = getLocalDateString(tomorrow);
    }

    function refreshServiceOptions() {
        serviceType.replaceChildren();
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = petType.value ? "Hizmet seçin" : "Önce tür seçin";
        serviceType.append(placeholder);

        const choices = services[petType.value] || [];
        choices.forEach(([value, label]) => {
            const option = document.createElement("option");
            option.value = value;
            option.textContent = label;
            serviceType.append(option);
        });
        serviceType.disabled = choices.length === 0;
    }

    function refreshTimeOptions() {
        timeInput.replaceChildren();
        const placeholder = document.createElement("option");
        placeholder.value = "";
        timeInput.append(placeholder);

        if (!dateInput.value) {
            placeholder.textContent = "Önce tarih seçin";
            return;
        }

        let appointments;
        try {
            appointments = readAppointments();
        } catch (error) {
            placeholder.textContent = "Saatler yüklenemedi";
            showStatus(error.message || "Randevu kayıtları okunamadı.", "danger");
            return;
        }

        placeholder.textContent = "Saat seçin";
        const bookedTimes = new Set(appointments
            .filter((appointment) => appointment.date === dateInput.value)
            .map((appointment) => appointment.time));

        timeSlots.forEach((time) => {
            const option = document.createElement("option");
            option.value = time;
            option.textContent = bookedTimes.has(time) ? `${time} - Dolu` : time;
            option.disabled = bookedTimes.has(time);
            timeInput.append(option);
        });
    }

    function formatDate(date) {
        return new Intl.DateTimeFormat("tr-TR", { dateStyle: "long" })
            .format(new Date(`${date}T12:00:00`));
    }

    function renderAppointments() {
        list.replaceChildren();
        let appointments;
        try {
            appointments = readAppointments();
        } catch (error) {
            const message = document.createElement("div");
            message.className = "col-lg-8 alert alert-danger";
            message.textContent = error.message || "Randevu kayıtları okunamadı.";
            list.append(message);
            return;
        }

        if (appointments.length === 0) {
            const message = document.createElement("p");
            message.className = "col-lg-8 text-center text-secondary";
            message.textContent = "Henüz randevu talebiniz yok.";
            list.append(message);
            return;
        }

        appointments
            .slice()
            .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
            .forEach((appointment) => {
                const column = document.createElement("div");
                column.className = "col-lg-8";
                const card = document.createElement("article");
                card.className = "appointment-item";
                const details = document.createElement("div");
                const heading = document.createElement("h3");
                heading.className = "h6 fw-bold mb-1";
                heading.textContent = `${appointment.petName} - ${appointment.serviceName}`;
                const description = document.createElement("p");
                description.className = "small text-secondary mb-0";
                description.textContent = `${formatDate(appointment.date)} · ${appointment.time} · ${appointment.ownerName} · ${appointment.petTypeName}`;
                details.append(heading, description);
                const cancelButton = document.createElement("button");
                cancelButton.type = "button";
                cancelButton.className = "btn btn-sm btn-outline-danger";
                cancelButton.textContent = "İptal Et";
                cancelButton.addEventListener("click", () => {
                    try {
                        const current = readAppointments();
                        const remaining = current.filter((entry) => entry.id !== appointment.id);
                        localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));
                        renderAppointments();
                        refreshTimeOptions();
                    } catch (error) {
                        showStatus(error.message || "Randevu iptal edilemedi.", "danger");
                    }
                });
                card.append(details, cancelButton);
                column.append(card);
                list.append(column);
            });
    }

    petType.addEventListener("change", refreshServiceOptions);
    dateInput.addEventListener("change", refreshTimeOptions);

    form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (!form.reportValidity()) return;

        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const date = dateInput.value;
        if (date < getLocalDateString(tomorrow)) {
            showStatus("Lütfen yarından itibaren bir tarih seçin.", "warning");
            return;
        }

        try {
            const appointments = readAppointments();
            if (appointments.some((appointment) => appointment.date === date && appointment.time === timeInput.value)) {
                refreshTimeOptions();
                showStatus("Bu saat az önce doldu. Lütfen başka bir saat seçin.", "warning");
                return;
            }

            const service = services[petType.value].find(([value]) => value === serviceType.value);
            if (!service) throw new Error("Lütfen geçerli bir bakım hizmeti seçin.");
            const petTypeName = petType.value === "cat" ? "Kedi" : "Köpek";
            const appointment = {
                id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
                ownerName: form.elements.ownerName.value.trim(),
                ownerEmail: form.elements.ownerEmail.value.trim(),
                ownerPhone: form.elements.ownerPhone.value.trim(),
                petName: form.elements.petName.value.trim(),
                petType: petType.value,
                petTypeName,
                petBreed: form.elements.petBreed.value.trim(),
                service: service[0],
                serviceName: service[1],
                date,
                time: timeInput.value,
                note: form.elements.appointmentNote.value.trim()
            };
            appointments.push(appointment);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(appointments));
            form.reset();
            refreshServiceOptions();
            refreshTimeOptions();
            renderAppointments();
            showStatus("Randevu talebiniz oluşturuldu.", "success");
        } catch (error) {
            showStatus(error.message || "Randevu kaydedilemedi.", "danger");
        }
    });

    setMinimumDate();
    refreshServiceOptions();
    refreshTimeOptions();
    renderAppointments();
})();
