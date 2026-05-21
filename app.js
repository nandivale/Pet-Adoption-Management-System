const STORE_KEYS = {
  pets: 'pams_pets',
  favorites: 'pams_favorites',
  applications: 'pams_applications',
  notifications: 'pams_notifications'
};

const APPLICATION_STAGES = ['Submitted', 'Under Review', 'Approved', 'Rejected'];

const defaultPets = [
  { id: 'PET-101', name: 'Milo', species: 'Dog', breed: 'Beagle', age: '2 years', location: 'Shelter A', temperament: 'Friendly, playful' },
  { id: 'PET-102', name: 'Luna', species: 'Cat', breed: 'Siamese', age: '1 year', location: 'Shelter B', temperament: 'Calm, affectionate' },
  { id: 'PET-103', name: 'Coco', species: 'Rabbit', breed: 'Mini Lop', age: '8 months', location: 'Shelter A', temperament: 'Gentle, shy' }
];

const getState = key => JSON.parse(localStorage.getItem(key) || 'null');
const setState = (key, value) => localStorage.setItem(key, JSON.stringify(value));

function initData() {
  if (!getState(STORE_KEYS.pets)) setState(STORE_KEYS.pets, defaultPets);
  if (!getState(STORE_KEYS.favorites)) setState(STORE_KEYS.favorites, []);
  if (!getState(STORE_KEYS.applications)) setState(STORE_KEYS.applications, []);
  if (!getState(STORE_KEYS.notifications)) setState(STORE_KEYS.notifications, []);
}

function addNotification(message, audience = 'user') {
  const notifications = getState(STORE_KEYS.notifications);
  notifications.unshift({ id: crypto.randomUUID(), message, audience, date: new Date().toISOString(), read: false });
  setState(STORE_KEYS.notifications, notifications);
  renderNotifications();
}

function renderPets() {
  const petList = document.getElementById('petList');
  const search = document.getElementById('petSearch').value.toLowerCase();
  const speciesFilter = document.getElementById('petFilterSpecies').value;
  const pets = getState(STORE_KEYS.pets);
  const favorites = getState(STORE_KEYS.favorites);

  const filtered = pets.filter(p => {
    const matchesText = `${p.id} ${p.name} ${p.species} ${p.breed}`.toLowerCase().includes(search);
    const matchesSpecies = speciesFilter === 'all' || p.species === speciesFilter;
    return matchesText && matchesSpecies;
  });

  petList.innerHTML = filtered.map(p => `
    <article class="pet-card">
      <h3>${p.name} <small>(${p.id})</small></h3>
      <p><strong>Species:</strong> ${p.species}</p>
      <p><strong>Breed:</strong> ${p.breed}</p>
      <p><strong>Age:</strong> ${p.age}</p>
      <p><strong>Location:</strong> ${p.location}</p>
      <p><strong>Temperament:</strong> ${p.temperament}</p>
      <div class="actions">
        <button class="btn secondary" onclick="toggleFavorite('${p.id}')">${favorites.includes(p.id) ? 'Unfavorite' : 'Favorite'}</button>
      </div>
    </article>
  `).join('');
}

function toggleFavorite(petId) {
  const favorites = getState(STORE_KEYS.favorites);
  const exists = favorites.includes(petId);
  const updated = exists ? favorites.filter(id => id !== petId) : [...favorites, petId];
  setState(STORE_KEYS.favorites, updated);
  const pet = getState(STORE_KEYS.pets).find(p => p.id === petId);
  addNotification(`${exists ? 'Removed from' : 'Added to'} favorites: ${pet?.name || petId}`, 'user');
  renderAll();
}

function renderEngagementPanels() {
  const favorites = getState(STORE_KEYS.favorites);
  const applications = getState(STORE_KEYS.applications);
  const pets = getState(STORE_KEYS.pets);

  document.getElementById('favoritesCount').textContent = favorites.length;
  document.getElementById('applicationsCount').textContent = applications.length;

  const favoritesList = document.getElementById('favoritesList');
  favoritesList.innerHTML = favorites.map(id => {
    const pet = pets.find(p => p.id === id);
    return `<li>${pet ? `${pet.name} (${pet.id}) - ${pet.species}` : id}</li>`;
  }).join('') || '<li>No favorite pets yet.</li>';

  const appHistory = document.getElementById('applicationHistory');
  appHistory.innerHTML = applications.map(a =>
    `<li>${a.id} — ${a.petId} — <strong>${a.stage}</strong> (${new Date(a.createdAt).toLocaleString()})</li>`
  ).join('') || '<li>No applications submitted.</li>';

  const personalizedUpdates = document.getElementById('personalizedUpdates');
  personalizedUpdates.innerHTML = applications
    .filter(a => favorites.includes(a.petId))
    .map(a => `<li>Update for favorite pet ${a.petId}: your application is <strong>${a.stage}</strong>.</li>`)
    .join('') || '<li>Personalized updates will appear here.</li>';
}

function submitApplication(event) {
  event.preventDefault();
  const formData = new FormData(event.target);
  const payload = Object.fromEntries(formData.entries());
  const applications = getState(STORE_KEYS.applications);

  const record = {
    id: `APP-${String(applications.length + 1).padStart(3, '0')}`,
    ...payload,
    documents: payload.documents.split(',').map(s => s.trim()).filter(Boolean),
    stage: 'Submitted',
    createdAt: new Date().toISOString()
  };

  applications.unshift(record);
  setState(STORE_KEYS.applications, applications);

  addNotification(`Application ${record.id} submitted for ${record.petId}.`, 'user');
  addNotification(`Admin alert: new application ${record.id} needs review.`, 'admin');

  event.target.reset();
  renderAll();
}

function nextStage(current) {
  const index = APPLICATION_STAGES.indexOf(current);
  return APPLICATION_STAGES[Math.min(index + 1, APPLICATION_STAGES.length - 1)];
}

function advanceStage(applicationId) {
  const applications = getState(STORE_KEYS.applications);
  const target = applications.find(a => a.id === applicationId);
  if (!target) return;
  const previous = target.stage;
  target.stage = nextStage(target.stage);
  setState(STORE_KEYS.applications, applications);

  if (target.stage !== previous) {
    addNotification(`Application ${target.id} moved from ${previous} to ${target.stage}.`, 'user');
    addNotification(`Admin update: ${target.id} now at ${target.stage}.`, 'admin');
  }
  renderAll();
}

function renderApplications() {
  const tbody = document.getElementById('applicationTableBody');
  const applications = getState(STORE_KEYS.applications);

  tbody.innerHTML = applications.map(a => {
    const stageClass = `stage-${a.stage.toLowerCase().replace(' ', '')}`.replace('underreview', 'review');
    return `
      <tr>
        <td>${a.id}</td>
        <td>${a.applicantName}</td>
        <td>${a.petId}</td>
        <td><span class="badge ${stageClass}">${a.stage}</span></td>
        <td><button class="btn secondary" onclick="advanceStage('${a.id}')">Advance</button></td>
      </tr>
    `;
  }).join('') || '<tr><td colspan="5">No applications yet.</td></tr>';
}

function renderNotifications() {
  const notificationFeed = document.getElementById('notificationFeed');
  const notifications = getState(STORE_KEYS.notifications);
  notificationFeed.innerHTML = notifications.map(n => `
    <li class="${n.read ? '' : 'unread'}">
      <strong>[${n.audience.toUpperCase()}]</strong> ${n.message}<br />
      <small>${new Date(n.date).toLocaleString()}</small>
    </li>
  `).join('') || '<li>No notifications yet.</li>';
}

function renderAll() {
  renderPets();
  renderEngagementPanels();
  renderApplications();
  renderNotifications();
}

function bindEvents() {
  document.getElementById('petSearch').addEventListener('input', renderPets);
  document.getElementById('petFilterSpecies').addEventListener('change', renderPets);
  document.getElementById('applicationForm').addEventListener('submit', submitApplication);

  const listingDialog = document.getElementById('listingDialog');
  document.getElementById('newListingBtn').addEventListener('click', () => listingDialog.showModal());
  document.getElementById('listingForm').addEventListener('submit', event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.target).entries());
    const pets = getState(STORE_KEYS.pets);
    const newPet = {
      id: `PET-${Math.floor(Math.random() * 900 + 100)}`,
      ...data
    };
    pets.unshift(newPet);
    setState(STORE_KEYS.pets, pets);
    listingDialog.close();
    event.target.reset();
    addNotification(`New listing: ${newPet.name} (${newPet.id}) is now available.`, 'user');
    addNotification(`Admin alert: new pet listing ${newPet.id} created.`, 'admin');
    renderAll();
  });

  document.getElementById('markReadBtn').addEventListener('click', () => {
    const notifications = getState(STORE_KEYS.notifications).map(n => ({ ...n, read: true }));
    setState(STORE_KEYS.notifications, notifications);
    renderNotifications();
  });

  document.getElementById('seedDataBtn').addEventListener('click', () => {
    localStorage.removeItem(STORE_KEYS.pets);
    localStorage.removeItem(STORE_KEYS.favorites);
    localStorage.removeItem(STORE_KEYS.applications);
    localStorage.removeItem(STORE_KEYS.notifications);
    initData();
    addNotification('Demo data reset completed.', 'admin');
    renderAll();
  });
}

initData();
bindEvents();
renderAll();

window.toggleFavorite = toggleFavorite;
window.advanceStage = advanceStage;
