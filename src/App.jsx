import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import brandMark from './assets/brand-mark.svg';
import chefImage from './assets/chef-avatar.jpeg';
import heroImage from './assets/hero-chef.jpeg';
import { api, DEMO_MODE, GOOGLE_CLIENT_ID, isGoogleConfigured } from './api';

const initialOrder = {
  gift_card_code: '',
  meals_count: 1,
  people_count: 1,
  note: '',
};

const initialGiftCard = {
  quantity: 1,
  meals_total: 10,
  people_limit: 4,
  expires_at: '',
};

const TERMS_STORAGE_KEY = 'mamimo_demo_terms_v1';

const MEAL_PRESENTATION = {
  'Gegrillte Kibbeh': {
    tag: '🔥 VOM GRILL',
    subtitle: 'Kibbeh Mashwiyyeh',
    background: 'meal-bg-yellow',
  },
  'Frittierte Kibbeh': {
    tag: '✨ EXTRA KNUSPRIG',
    subtitle: 'Kibbeh Maqliyeh',
    background: 'meal-bg-peach',
  },
  'Gefüllte Weinblätter': {
    tag: '🌿 AUS DER HEIMAT',
    subtitle: 'Warak Enab',
    background: 'meal-bg-lime',
  },
  'Gemischter Grillteller': {
    tag: '🔥 CHEFS SPEZIALITÄT',
    subtitle: 'Mashawi',
    background: 'meal-bg-pink',
  },
  'Freekeh mit Lamm': {
    tag: '⭐ HAUSGEMACHT',
    subtitle: 'Freekeh bil Lahmeh',
    background: 'meal-bg-cream',
  },
  'Freekeh mit Hähnchen': {
    tag: '💛 MIT LIEBE',
    subtitle: 'Freekeh bil Djej',
    background: 'meal-bg-blue',
  },
  'Gefülltes Gemüse': {
    tag: '🥬 TRADITIONELL',
    subtitle: 'Mahshi',
    background: 'meal-bg-lime',
  },
  'Bulgur-Pilaw': {
    tag: '🍚 GUT & LECKER',
    subtitle: 'Burgul',
    background: 'meal-bg-yellow',
  },
  Kabsa: {
    tag: '🍛 REISLIEBE',
    subtitle: 'Kabsa – Gewürzreis',
    background: 'meal-bg-yellow',
  },
  Maqluba: {
    tag: '✨ BESONDERS LECKER',
    subtitle: 'Maqluba – gestürzter Reis',
    background: 'meal-bg-peach',
  },
  Falafel: {
    tag: '🌱 KNUSPRIG & VEGGIE',
    subtitle: 'Falafel',
    background: 'meal-bg-lime',
  },
  'Hähnchen-Fatteh': {
    tag: '💛 WIE ZU HAUSE',
    subtitle: 'Fattet Djej',
    background: 'meal-bg-cream',
  },
  'Pommes frites': {
    tag: '🍟 LIEBLINGSSNACK',
    subtitle: 'Pommes',
    background: 'meal-bg-yellow',
  },
  Lachsfilet: {
    tag: '🐟 AUS DEM MEER',
    subtitle: 'Gegrillter Lachs',
    background: 'meal-bg-blue',
  },
};

const FALLBACK_PRESENTATION = {
  tag: '⭐ HAUSGEMACHT',
  subtitle: 'Mit Liebe zubereitet',
  background: 'meal-bg-cream',
};

const MEAL_ORDER = [
  'Gegrillte Kibbeh',
  'Frittierte Kibbeh',
  'Gefüllte Weinblätter',
  'Gemischter Grillteller',
  'Freekeh mit Lamm',
  'Freekeh mit Hähnchen',
  'Gefülltes Gemüse',
  'Bulgur-Pilaw',
  'Kabsa',
  'Maqluba',
  'Falafel',
  'Hähnchen-Fatteh',
  'Pommes frites',
  'Lachsfilet',
];

function getMealPresentation(meal) {
  return MEAL_PRESENTATION[meal.name] || FALLBACK_PRESENTATION;
}

function statusLabel(status) {
  return {
    pending: 'Wartet auf den Chef',
    confirmed: 'Bestätigt',
    declined: 'Abgelehnt',
    rejected: 'Abgelehnt',
    cancelled: 'Storniert',
  }[status] || status;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('de-DE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function getLocalDateTimeValue() {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}

function getSharedGiftCardCode() {
  return new URLSearchParams(window.location.search).get('gift_card')?.trim().toUpperCase() || '';
}

function App() {
  const googleButton = useRef(null);
  const isChefRoute = window.location.pathname.replace(/\/+$/, '') === '/chef';
  const [meals, setMeals] = useState([]);
  const [selectedMeal, setSelectedMeal] = useState(null);
  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [fulfillmentDrafts, setFulfillmentDrafts] = useState({});
  const [giftCards, setGiftCards] = useState([]);
  const [ownedGiftCards, setOwnedGiftCards] = useState([]);
  const [voucherCard, setVoucherCard] = useState(null);
  const [voucherChecking, setVoucherChecking] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loginOpen, setLoginOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(
    () => localStorage.getItem(TERMS_STORAGE_KEY) === 'accepted',
  );
  const [termsOpen, setTermsOpen] = useState(
    () => localStorage.getItem(TERMS_STORAGE_KEY) !== 'accepted',
  );
  const [termsChecked, setTermsChecked] = useState(false);
  const [orderForm, setOrderForm] = useState(() => ({
    ...initialOrder,
    gift_card_code: getSharedGiftCardCode(),
  }));
  const [giftCardForm, setGiftCardForm] = useState(initialGiftCard);
  const [editingGiftCard, setEditingGiftCard] = useState(null);
  const [giftCardActionId, setGiftCardActionId] = useState(null);
  const [chefOrderFilter, setChefOrderFilter] = useState('all');
  const [chefOrderSearch, setChefOrderSearch] = useState('');
  const [extraJuice, setExtraJuice] = useState(false);
  const [extraCookie, setExtraCookie] = useState(false);

  const isChef = user?.role === 'chef' || user?.role === 'admin';
  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.is_read).length,
    [notifications],
  );
  const firstName = user?.first_name || user?.email?.split('@')[0] || 'Gast';
  const menuUnlocked = Boolean(user && voucherCard);
  const orderedMeals = useMemo(
    () => [...meals].sort((first, second) => {
      const firstIndex = MEAL_ORDER.indexOf(first.name);
      const secondIndex = MEAL_ORDER.indexOf(second.name);
      return (firstIndex === -1 ? MEAL_ORDER.length : firstIndex)
        - (secondIndex === -1 ? MEAL_ORDER.length : secondIndex);
    }),
    [meals],
  );
  const chefOrderStats = useMemo(() => ({
    all: orders.length,
    pending: orders.filter((order) => order.status === 'pending').length,
    confirmed: orders.filter((order) => order.status === 'confirmed').length,
    declined: orders.filter((order) => ['declined', 'rejected', 'cancelled'].includes(order.status)).length,
    meals: orders.reduce((total, order) => total + Number(order.meals_count || 0), 0),
  }), [orders]);
  const visibleChefOrders = useMemo(() => {
    const search = chefOrderSearch.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesFilter = chefOrderFilter === 'all'
        || (chefOrderFilter === 'declined'
          ? ['declined', 'rejected', 'cancelled'].includes(order.status)
          : order.status === chefOrderFilter);
      if (!matchesFilter) return false;
      if (!search) return true;
      const customer = order.customer || {};
      return [
        order.id,
        order.meal_name,
        order.gift_card_code,
        customer.email,
        customer.first_name,
        customer.last_name,
      ].filter(Boolean).join(' ').toLowerCase().includes(search);
    });
  }, [chefOrderFilter, chefOrderSearch, orders]);

  const showError = useCallback((value) => {
    setError(value?.message || 'Etwas ist schiefgelaufen.');
  }, []);

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    try {
      setNotifications(await api.getNotifications());
    } catch (requestError) {
      showError(requestError);
    }
  }, [showError, user]);

  const loadOrders = useCallback(async () => {
    if (!user) return;
    try {
      setOrders(await api.getOrders());
    } catch (requestError) {
      showError(requestError);
    }
  }, [showError, user]);

  const loadWallet = useCallback(async () => {
    if (!user || isChef) return;
    try {
      const cards = await api.getMyGiftCards();
      const activeCard = cards.find((card) => card.is_redeemable);
      setOwnedGiftCards(cards);
      setVoucherCard(activeCard || null);
      if (activeCard) {
        setOrderForm((current) => ({ ...current, gift_card_code: activeCard.code }));
      }
    } catch (requestError) {
      showError(requestError);
    }
  }, [isChef, showError, user]);

  const loadDashboard = useCallback(async () => {
    await Promise.all([loadOrders(), loadNotifications(), loadWallet()]);
    if (isChef) {
      try {
        setGiftCards(await api.getGiftCards());
      } catch (requestError) {
        showError(requestError);
      }
    }
  }, [isChef, loadNotifications, loadOrders, loadWallet, showError]);

  useEffect(() => {
    if (!user || isChefRoute) return;
    setLoading(true);
    api.getMeals()
      .then(setMeals)
      .catch(showError)
      .finally(() => setLoading(false));
  }, [isChefRoute, showError, user]);

  useEffect(() => {
    if (!localStorage.getItem('mamimo_token')) return;
    api.getCurrentUser()
      .then(setUser)
      .catch(() => localStorage.removeItem('mamimo_token'));
  }, []);

  useEffect(() => {
    if (user && (!isChef || isChefRoute)) loadDashboard();
  }, [isChef, isChefRoute, loadDashboard, user]);

  useEffect(() => {
    if (!loginOpen || !googleButton.current || !isGoogleConfigured() || !window.google?.accounts?.id) {
      return;
    }
    googleButton.current.replaceChildren();
    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: ({ credential }) => {
        api.googleLogin(credential)
          .then((response) => {
            localStorage.setItem('mamimo_token', response.token);
            setUser(response.user);
            setLoginOpen(false);
            setMessage(`Willkommen ${response.user.first_name || response.user.email}!`);
          })
          .catch(showError);
      },
    });
    window.google.accounts.id.renderButton(googleButton.current, {
      theme: 'outline',
      size: 'large',
      shape: 'pill',
      width: 280,
    });
  }, [loginOpen, showError]);

  function selectMeal(meal) {
    setSelectedMeal(meal);
    document.getElementById('meine-bestellung')?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }

  async function loginDemo(role) {
    setError('');
    try {
      const response = await api.demoLogin(role);
      localStorage.setItem('mamimo_token', response.token);
      setUser(response.user);
      setLoginOpen(false);
      setMessage('Kunden-Demo ist aktiv.');
    } catch (requestError) {
      showError(requestError);
    }
  }

  async function verifyVoucher(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!user) {
      setLoginOpen(true);
      setError('Melde dich zuerst an, um deinen Gutscheincode zu prüfen.');
      return;
    }
    const code = orderForm.gift_card_code.trim().toUpperCase();
    if (!code) {
      setError('Gib zuerst den Code deiner Geschenkkarte ein.');
      return;
    }
    setVoucherChecking(true);
    try {
      const card = await api.validateGiftCard(code);
      setOrderForm((current) => ({ ...current, gift_card_code: card.code }));
      setOwnedGiftCards((current) => [
        card,
        ...current.filter((ownedCard) => ownedCard.id !== card.id),
      ]);
      setVoucherCard(card);
      setMessage(`Gutscheincode akzeptiert. Noch ${card.remaining_meals} Mahlzeit(en) verfügbar.`);
    } catch (requestError) {
      setVoucherCard(null);
      showError(requestError);
    } finally {
      setVoucherChecking(false);
    }
  }

  function acceptTerms() {
    if (!termsChecked) return;
    localStorage.setItem(TERMS_STORAGE_KEY, 'accepted');
    setTermsAccepted(true);
    setTermsOpen(false);
    setMessage('Danke! Du kannst Mamimo jetzt als Testversion verwenden.');
  }

  function openTerms() {
    setTermsChecked(true);
    setTermsOpen(true);
  }

  function openPreview() {
    setError('');
    if (!user) {
      setLoginOpen(true);
      setError('Melde dich zuerst an, um eine Bestellung zu erstellen.');
      return;
    }
    if (!voucherCard) {
      setError('Prüfe zuerst deinen Gutscheincode.');
      scrollToSection('speisekarte');
      return;
    }
    if (!selectedMeal) {
      setError('Wähle zuerst ein Lieblingsgericht aus.');
      return;
    }
    setPreviewOpen(true);
  }

  async function submitOrder(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!user) {
      setPreviewOpen(false);
      setLoginOpen(true);
      setError('Melde dich zuerst an, damit wir deine Bestellung zuordnen können.');
      return;
    }
    if (!selectedMeal) {
      setError('Wähle zuerst dein Essen aus.');
      return;
    }
    if (
      !voucherCard
      || orderForm.gift_card_code.trim().toUpperCase() !== voucherCard.code
    ) {
      setPreviewOpen(false);
      setSelectedMeal(null);
      setVoucherCard(null);
      setError('Prüfe deinen Gutscheincode erneut, bevor du bestellst.');
      return;
    }
    setSubmitting(true);
    try {
      const extras = [
        extraJuice ? 'Apfelsaft' : '',
        extraCookie ? 'Keks' : '',
      ].filter(Boolean);
      await api.createOrder({
        meal: selectedMeal.id,
        ...orderForm,
        note: [orderForm.note, extras.length ? `Extras: ${extras.join(', ')}` : '']
          .filter(Boolean)
          .join(' | '),
      });
      setMessage('Deine Bestellung wurde gesendet. Der Chef bestätigt sie gleich.');
      setPreviewOpen(false);
      setOrderForm(initialOrder);
      setSelectedMeal(null);
      setExtraJuice(false);
      setExtraCookie(false);
      await Promise.all([loadOrders(), loadNotifications(), loadWallet()]);
    } catch (requestError) {
      showError(requestError);
    } finally {
      setSubmitting(false);
    }
  }

  async function decideOrder(order, decision) {
    setError('');
    const fulfillmentInput = fulfillmentDrafts[order.id] || '';
    if (decision === 'confirm' && !fulfillmentInput) {
      setError('Wähle zuerst den voraussichtlichen Termin für die Bestellung.');
      return;
    }

    let fulfillmentAt = null;
    if (fulfillmentInput) {
      const parsedDate = new Date(fulfillmentInput);
      if (Number.isNaN(parsedDate.getTime()) || parsedDate <= new Date()) {
        setError('Der Termin muss in der Zukunft liegen.');
        return;
      }
      fulfillmentAt = parsedDate.toISOString();
    }

    try {
      const chefNote =
        decision === 'confirm'
          ? 'Deine Bestellung wurde vom Chef bestätigt.'
          : 'Leider kann der Chef diese Bestellung gerade nicht annehmen.';
      const updatedOrder = await api.decideOrder(order.id, decision, chefNote, fulfillmentAt);
      setOrders((current) =>
        current.map((item) => (item.id === order.id ? updatedOrder : item)),
      );
      setFulfillmentDrafts((current) => {
        const next = { ...current };
        delete next[order.id];
        return next;
      });
      setMessage(
        decision === 'confirm'
          ? 'Bestellung bestätigt und Kunde benachrichtigt.'
          : 'Bestellung abgelehnt und Kunde benachrichtigt.',
      );
      await loadNotifications();
    } catch (requestError) {
      showError(requestError);
    }
  }

  async function generateGiftCards(event) {
    event.preventDefault();
    try {
      const cards = await api.createGiftCards({
        ...giftCardForm,
        expires_at: giftCardForm.expires_at
          ? `${giftCardForm.expires_at}T23:59:59Z`
          : null,
      });
      setGiftCards((current) => [...cards, ...current]);
      setMessage(`${cards.length} Geschenkkarte(n) wurden erstellt.`);
    } catch (requestError) {
      showError(requestError);
    }
  }

  function startEditingGiftCard(card) {
    setError('');
    setEditingGiftCard({
      ...card,
      expires_at: card.expires_at ? card.expires_at.slice(0, 10) : '',
    });
  }

  function updateEditingGiftCardField(event) {
    const { name, type, value, checked } = event.target;
    setEditingGiftCard((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }));
  }

  async function saveGiftCard(event) {
    event.preventDefault();
    if (!editingGiftCard) return;
    setGiftCardActionId(editingGiftCard.id);
    try {
      const updatedCard = await api.updateGiftCard(editingGiftCard.id, {
        meals_total: editingGiftCard.meals_total,
        people_limit: editingGiftCard.people_limit,
        active: editingGiftCard.active,
        expires_at: editingGiftCard.expires_at
          ? `${editingGiftCard.expires_at}T23:59:59Z`
          : null,
      });
      setGiftCards((current) => current.map((card) => (
        card.id === updatedCard.id ? updatedCard : card
      )));
      setEditingGiftCard(null);
      setMessage(`Geschenkkarte ${updatedCard.code} wurde aktualisiert.`);
    } catch (requestError) {
      showError(requestError);
    } finally {
      setGiftCardActionId(null);
    }
  }

  async function toggleGiftCard(card) {
    setGiftCardActionId(card.id);
    try {
      const updatedCard = await api.updateGiftCard(card.id, { active: !card.active });
      setGiftCards((current) => current.map((item) => (
        item.id === updatedCard.id ? updatedCard : item
      )));
      setMessage(updatedCard.active ? 'Geschenkkarte wurde aktiviert.' : 'Geschenkkarte wurde deaktiviert.');
    } catch (requestError) {
      showError(requestError);
    } finally {
      setGiftCardActionId(null);
    }
  }

  async function deleteGiftCard(card) {
    if (!window.confirm(`Geschenkkarte ${card.code} wirklich löschen?`)) return;
    setGiftCardActionId(card.id);
    try {
      await api.deleteGiftCard(card.id);
      setGiftCards((current) => current.filter((item) => item.id !== card.id));
      setMessage(`Geschenkkarte ${card.code} wurde gelöscht.`);
    } catch (requestError) {
      showError(requestError);
    } finally {
      setGiftCardActionId(null);
    }
  }

  async function copyGiftCardCode(card) {
    if (!navigator.clipboard) {
      showError(new Error('Das Kopieren wird von diesem Browser nicht unterstützt.'));
      return;
    }
    try {
      await navigator.clipboard.writeText(card.code);
      setMessage(`Der Code ${card.code} wurde kopiert.`);
    } catch (requestError) {
      showError(requestError);
    }
  }

  async function shareGiftCard(card) {
    const shareUrl = `${window.location.origin}/?gift_card=${encodeURIComponent(card.code)}#speisekarte`;
    const shareText = [
      '🎁 Eine Geschenkkarte von Mamimo für dich!',
      `Code: ${card.code}`,
      `${card.meals_total} Mahlzeit(en) für bis zu ${card.people_limit} Person(en).`,
      card.expires_at ? `Gültig bis: ${formatDate(card.expires_at)}` : 'Ohne Ablaufdatum.',
      'Bei der Bestellung den Code eingeben:',
    ].join('\n');
    const shareData = {
      title: 'Mamimo Geschenkkarte',
      text: shareText,
      url: shareUrl,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        setMessage('Die Geschenkkarte wurde geteilt.');
      } catch (requestError) {
        if (requestError?.name !== 'AbortError') showError(requestError);
      }
      return;
    }

    if (!navigator.clipboard) {
      showError(new Error('Das Teilen wird von diesem Browser nicht unterstützt.'));
      return;
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      setMessage('Der Teilen-Text und Link wurden kopiert.');
    } catch (requestError) {
      showError(requestError);
    }
  }

  async function markNotificationRead(notification) {
    if (notification.is_read) return;
    try {
      await api.markNotificationRead(notification.id);
      setNotifications((current) =>
        current.map((item) => (item.id === notification.id ? { ...item, is_read: true } : item)),
      );
    } catch (requestError) {
      showError(requestError);
    }
  }

  async function markAllNotificationsRead() {
    try {
      await api.markAllNotificationsRead();
      setNotifications((current) => current.map((item) => ({ ...item, is_read: true })));
    } catch (requestError) {
      showError(requestError);
    }
  }

  function logout() {
    localStorage.removeItem('mamimo_token');
    setUser(null);
    setAccountMenuOpen(false);
    setMeals([]);
    setOwnedGiftCards([]);
    setVoucherCard(null);
    setSelectedMeal(null);
    setOrders([]);
    setGiftCards([]);
    setNotifications([]);
    setMessage('Du bist jetzt abgemeldet.');
  }

  function updateOrderField(event) {
    const { name, value } = event.target;
    if (name === 'gift_card_code') {
      setVoucherCard(null);
      setSelectedMeal(null);
    }
    setOrderForm((current) => ({ ...current, [name]: value }));
  }

  function updateGiftCardField(event) {
    setGiftCardForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function scrollToSection(id) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="site" id="top">
      <header className="site-header">
        <div className="header-inner container">
          <a className="logo" href={isChefRoute ? '/' : '#top'} aria-label="Mamimo – Startseite">
            <span className="logo-type"><span className="logo-word-main">mami</span><span className="logo-word-accent">mo</span></span>
            <img className="brand-mark" src={brandMark} alt="" aria-hidden="true" width="57" height="48" />
          </a>
          <nav className="nav" aria-label="Hauptnavigation">
            {isChefRoute ? (
              <a href="/">Zur Startseite</a>
            ) : (
              <>
                <a href="#speisekarte">Speisekarte</a>
                <a href="#so-gehts">So funktioniert&apos;s</a>
                <a href="#unser-chef">Unser Chef</a>
                {user && !isChef && <a href="#konto">Mein Bereich</a>}
              </>
            )}
          </nav>
          {user ? (
            <div className="account-actions">
              <button className="notification-button" type="button" onClick={() => scrollToSection(isChefRoute ? 'chef-notifications' : 'benachrichtigungen')} aria-label="Benachrichtigungen öffnen">
                🔔 {unreadCount > 0 && <span>{unreadCount}</span>}
              </button>
              <button className="header-account" type="button" onClick={() => setAccountMenuOpen((open) => !open)} aria-expanded={accountMenuOpen} aria-haspopup="menu" aria-label={`${firstName} Konto`}>
                <span className="header-avatar">{firstName.slice(0, 1).toUpperCase()}</span>
                <span className="header-account-copy"><strong>{firstName}</strong><small>{isChef ? 'Chef' : 'Kunde'}</small></span>
                <span className="header-account-arrow" aria-hidden="true">{accountMenuOpen ? '⌃' : '⌄'}</span>
              </button>
              {accountMenuOpen && (
                <div className="account-menu" role="menu">
                  <div className="account-menu-header">
                    <span className="header-avatar">{firstName.slice(0, 1).toUpperCase()}</span>
                    <div><strong>{firstName}</strong><small>{user.email}</small></div>
                  </div>
                  <div className="account-menu-divider" />
                  {!isChefRoute && !isChef && (
                    <button className="account-menu-action" type="button" role="menuitem" onClick={() => { setAccountMenuOpen(false); scrollToSection('konto'); }}>
                      <span>♙</span> Mein Bereich <b>→</b>
                    </button>
                  )}
                  {isChefRoute && isChef && (
                    <button className="account-menu-action" type="button" role="menuitem" onClick={() => { setAccountMenuOpen(false); scrollToSection('chef-orders'); }}>
                      <span>▤</span> Dashboard <b>→</b>
                    </button>
                  )}
                  <button className="account-menu-action account-menu-logout" type="button" role="menuitem" onClick={logout}>
                    <span>↪</span> Abmelden <b>→</b>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              className="header-button"
              type="button"
              onClick={() => isChefRoute
                ? setLoginOpen(true)
                : document.getElementById('speisekarte')?.scrollIntoView({ behavior: 'smooth' })}
            >
              {isChefRoute ? 'Chef anmelden' : 'Jetzt auswählen'} <span>↗</span>
            </button>
          )}
        </div>
      </header>

      <main>
        {!isChefRoute && (
          <>
        <section className="hero">
          <div className="hero-grid container">
            <div className="hero-content">
              <div className="hero-kicker"><span className="kicker-dot" /> WILLKOMMEN BEI MAMIMO</div>
              <h1>Heute gibt&apos;s nur,<br /><span>was DU magst!</span></h1>
              <p className="hero-lead">
                Dein Lieblingsessen, nur für dich gekocht. Such dir etwas Leckeres aus – unser Chef steht schon in der Küche und wartet auf deine Bestellung!
              </p>
              <div className="hero-buttons">
                <a className="button button-primary" href="#speisekarte">Mein Essen aussuchen <span>↗</span></a>
                <a className="button button-quiet" href="#unser-chef">Wer kocht für mich? <span>→</span></a>
              </div>
              <div className="hero-promise">
                <span className="smile-faces">🍕 <b>♥</b> 🍝</span>
                <span><strong>Mit Liebe gemacht.</strong><br />Für unseren allerliebsten Gast.</span>
              </div>
            </div>
            <div className="hero-visual" aria-label="Unser fröhlicher Chef">
              <div className="hero-blob" />
              <div className="hero-photo-wrap"><img src={heroImage} alt="Unser gut gelaunter Chef mit Kochmütze zeigt beide Daumen nach oben" /></div>
              <div className="floating-note note-blue">Alles frisch<br /><strong>für dich gemacht!</strong> ✨</div>
              <div className="floating-note note-lime"><span>♥</span> Mit ganz viel<br />Liebe gekocht</div>
              <div className="chef-stamp"><span>😋</span><small>YUMMY!</small></div>
              <span className="hero-spark hero-spark-1">✳</span>
              <span className="hero-spark hero-spark-2">✦</span>
            </div>
          </div>
        </section>

        <div className="ribbon">
          <div className="ribbon-items container">
            <span>✦ GEMÜTLICH</span>
            <span>♥ HAUSGEMACHT</span>
            <span>✳ MIT LIEBE</span>
            <span>🍋 EINFACH LECKER</span>
            <span>☀ FÜR DICH</span>
          </div>
        </div>

        {!user ? (
          <section className="menu-access-gate container" id="speisekarte" aria-labelledby="menu-access-title">
            <div className="menu-gate-card">
              <div className="menu-gate-icon">🔐</div>
              <div>
                <div className="section-eyebrow">DEIN GESCHÜTZTER BEREICH <span>✳</span></div>
                <h2 id="menu-access-title">Melde dich an, um die Speisekarte zu sehen.</h2>
                <p>Deine Auswahl und deine Bestellungen bleiben dadurch sicher deinem Konto zugeordnet.</p>
              </div>
              <button className="header-button" type="button" onClick={() => setLoginOpen(true)}>Jetzt anmelden <span>↗</span></button>
            </div>
          </section>
        ) : !menuUnlocked ? (
          <section className="voucher-gate container" id="speisekarte" aria-labelledby="voucher-gate-title">
            <div className="voucher-gate-card">
              <div className="voucher-gate-icon">🎁</div>
              <div className="section-eyebrow">SCHRITT 01 · GUTSCHEIN PRÜFEN <span>✳</span></div>
              <h2 id="voucher-gate-title">Gib zuerst deinen Gutscheincode ein.</h2>
              <p>Mit einer gültigen Geschenkkarte wird die Speisekarte für dich freigeschaltet.</p>
              <form className="voucher-form" onSubmit={verifyVoucher}>
                <label htmlFor="voucher-code">Geschenkkarten-Code</label>
                <div className="voucher-input-row">
                  <input
                    id="voucher-code"
                    name="gift_card_code"
                    value={orderForm.gift_card_code}
                    onChange={updateOrderField}
                    placeholder="z. B. MAMIMO-..."
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck="false"
                  />
                  <button className="header-button" type="submit" disabled={voucherChecking}>
                    {voucherChecking ? 'Wird geprüft ...' : 'Code prüfen'} <span>↗</span>
                  </button>
                </div>
              </form>
              {message && <div className="notice notice-success">{message}</div>}
              {error && <div className="notice notice-error">{error}</div>}
            </div>
          </section>
        ) : (
        <section className="menu-section container" id="speisekarte" aria-labelledby="menu-heading">
          <div className="section-heading">
            <div>
              <div className="section-eyebrow">UNSERE SPEISEKARTE <span>✳</span></div>
              <h2 id="menu-heading">Worauf hast du <em>Appetit?</em></h2>
              <p>14 leckere Spezialitäten. Eine schwere Entscheidung. Du bist die Chefin! 😉</p>
            </div>
            <span className="menu-count"><span>🍽</span> {orderedMeals.length || 14} Lieblingsgerichte</span>
          </div>
          <div className="wallet-status" role="status">
            <span className="wallet-status-icon">🎁</span>
            <span className="wallet-status-copy">
              <strong>Dein Guthaben ist aktiv</strong>
              <small>{voucherCard.remaining_meals} Mahlzeit(en) · {voucherCard.remaining_people} Person(en) · {ownedGiftCards.length} Geschenkkarte(n)</small>
            </span>
            <span className="wallet-status-badge">BEREIT</span>
          </div>

          <div className="menu-layout">
            <div className="meal-grid" role="group" aria-label="Wähle ein Lieblingsgericht">
              {loading && <p className="loading-state">Die Küche wird vorbereitet ...</p>}
              {!loading && orderedMeals.map((meal) => {
                const presentation = getMealPresentation(meal);
                const selected = selectedMeal?.id === meal.id;
                return (
                  <button
                    className={`meal-card ${selected ? 'is-selected' : ''}`}
                    type="button"
                    key={meal.id}
                    onClick={() => selectMeal(meal)}
                    aria-pressed={selected}
                  >
                    <span className={`meal-image ${presentation.background}`}>
                      <span className="meal-fallback" aria-hidden="true">{meal.emoji || '🍽️'}</span>
                      {meal.image_url && (
                        <span
                          className="meal-photo"
                          role="img"
                          aria-label={`Foto von ${meal.name}`}
                          style={{ backgroundImage: `url("${meal.image_url}")` }}
                        />
                      )}
                      <span className="food-star" aria-hidden="true">✳</span>
                    </span>
                    <span className="meal-details">
                      <span className="meal-tag">{presentation.tag}</span>
                      <strong>{meal.name}</strong>
                      <small>{meal.description}</small>
                      <span className="meal-subtitle">{presentation.subtitle}</span>
                      <span className="meal-bottom">
                        <span className="meal-time">♥ Mit Liebe gemacht</span>
                        <span className="pick-button">
                          <span className="pick-before">{selected ? 'Gewählt ✓' : 'Auswählen +'}</span>
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <aside className="order-box" id="meine-bestellung" aria-label="Deine Essensauswahl">
              <div className="order-title">
                <div className="order-icon">🧾</div>
                <div><h3>Meine Bestellung</h3><p>Ganz allein für dich!</p></div>
              </div>
              <div className="order-divider" />
              <p className="order-label">DEIN LIEBLINGSESSEN</p>
              {selectedMeal ? (
                <div className="chosen-meal is-visible">
                  <span>{selectedMeal.emoji || '🍽️'}</span>
                  <div><strong>{selectedMeal.name}</strong><small>{getMealPresentation(selectedMeal).subtitle}</small></div>
                  <b>♥</b>
                </div>
              ) : (
                <div className="empty-meal">
                  <div className="empty-emoji">🍽️</div>
                  <p>Such dir links etwas<br /><strong>Leckeres aus!</strong></p>
                </div>
              )}
              <div className="order-divider" />
              <p className="order-label">NOCH EIN KLEINES EXTRA?</p>
              <div className="extras">
                <button className={`extra-item ${extraJuice ? 'is-checked' : ''}`} type="button" onClick={() => setExtraJuice((value) => !value)}>
                  🧃 Apfelsaft <span className="plus">{extraJuice ? '✓' : '+'}</span>
                </button>
                <button className={`extra-item ${extraCookie ? 'is-checked' : ''}`} type="button" onClick={() => setExtraCookie((value) => !value)}>
                  🍪 Keks <span className="plus">{extraCookie ? '✓' : '+'}</span>
                </button>
              </div>
              <div className="order-divider" />
              <div className="price-line"><span>Zu bezahlen</span><strong>1 Lächeln ☺</strong></div>
              <button className="order-submit" type="button" onClick={openPreview} disabled={!selectedMeal}>
                <span>{selectedMeal ? 'Bestellung ansehen' : 'Erst ein Essen wählen'}</span><span aria-hidden="true">↗</span>
              </button>
              <p className="demo-note">♡ Keine echte Bestellung – nur zum Spaß!</p>
            </aside>
          </div>
        </section>
        )}

        <section className="steps-section" id="so-gehts" aria-labelledby="steps-title">
          <div className="container">
            <div className="section-eyebrow center">KINDERLEICHT <span>✳</span></div>
            <h2 id="steps-title">So einfach geht&apos;s!</h2>
            <div className="steps-grid">
              <div className="step"><span className="step-graphic step-graphic-blue">👀</span><div><small>SCHRITT 01</small><h3>Schau dich um</h3><p>Entdecke deine Lieblingsgerichte.</p></div></div>
              <div className="step"><span className="step-graphic step-graphic-yellow">👆</span><div><small>SCHRITT 02</small><h3>Such dir etwas aus</h3><p>Einfach auf dein Essen tippen!</p></div></div>
              <div className="step"><span className="step-graphic step-graphic-lime">👨‍🍳</span><div><small>SCHRITT 03</small><h3>Der Chef zaubert</h3><p>Und dann heißt es: Guten Appetit!</p></div></div>
            </div>
          </div>
        </section>

        <section className="chef-section container" id="unser-chef">
          <div className="chef-mini-photo"><img src={chefImage} alt="Unser Chef" /></div>
          <div>
            <div className="section-eyebrow">DAS HERZ HINTER DEM ESSEN ✳</div>
            <h2>Unser Chef macht&apos;s möglich.</h2>
            <p>Mit Erfahrung, guten Zutaten und einer großen Portion Freude. Deine Bestellung wird erst nach seiner Bestätigung zubereitet.</p>
          </div>
          <a className="chef-cta" href="#speisekarte">Zur Speisekarte <span>↗</span></a>
        </section>

        {user && !isChefRoute && !isChef && (
          <section className="dashboard-section container" id="konto">
            <div className="dashboard-heading">
              <div>
                <div className="section-eyebrow">DEIN MAMIMO BEREICH <span>✳</span></div>
                <h2>Hallo, {firstName}!</h2>
              </div>
              <button type="button" className="dashboard-refresh" onClick={loadDashboard}>Aktualisieren ↻</button>
            </div>

            {message && <div className="notice notice-success">{message}</div>}
            {error && <div className="notice notice-error">{error}</div>}

            <div className="dashboard-grid">
              {isChef && (
                <article className="dashboard-card">
                  <h3>🎁 Geschenkkarten erstellen</h3>
                  <form className="dashboard-form" onSubmit={generateGiftCards}>
                    <label>Anzahl<input name="quantity" type="number" min="1" max="100" value={giftCardForm.quantity} onChange={updateGiftCardField} /></label>
                    <label>Gerichte pro Karte<input name="meals_total" type="number" min="1" value={giftCardForm.meals_total} onChange={updateGiftCardField} /></label>
                    <label>Personen pro Karte<input name="people_limit" type="number" min="1" value={giftCardForm.people_limit} onChange={updateGiftCardField} /></label>
                    <label>Gültig bis<input name="expires_at" type="date" value={giftCardForm.expires_at} onChange={updateGiftCardField} /></label>
                    <button className="header-button" type="submit">Karten generieren ↗</button>
                  </form>
                  <div className="card-list">
                    {giftCards.slice(0, 6).map((card) => <div className="gift-card-row" key={card.id}><strong>{card.code}</strong><span>{card.remaining_meals} Mahlzeiten · {card.remaining_people} Personen</span></div>)}
                  </div>
                </article>
              )}

              <article className="dashboard-card">
                <div className="card-heading"><h3>{isChef ? '📋 Eingehende Bestellungen' : '📋 Meine Bestellungen'}</h3><span>{orders.length}</span></div>
                {orders.length === 0 ? <p className="dashboard-empty">Noch keine Bestellungen vorhanden.</p> : (
                  <div className="order-list">
                    {orders.map((order) => (
                      <div className="dashboard-order" key={order.id}>
                        <div>
                          <strong>{order.meal_name || order.meal?.name}</strong>
                          <small>{order.customer?.email || 'Deine Bestellung'} · {order.meals_count} Mahlzeit(en) · {order.people_count} Person(en)</small>
                          {order.fulfillment_at ? (
                            <small className="order-fulfillment">Voraussichtlich: {formatDate(order.fulfillment_at)}</small>
                          ) : order.status === 'pending' ? (
                            <small className="order-fulfillment is-pending">Termin wird nach Bestätigung festgelegt.</small>
                          ) : null}
                        </div>
                        <span className={`status status-${order.status}`}>{statusLabel(order.status)}</span>
                        {isChef && order.status === 'pending' && (
                          <div className="order-actions">
                            <button type="button" onClick={() => decideOrder(order, 'confirm')}>Bestätigen</button>
                            <button type="button" onClick={() => decideOrder(order, 'decline')}>Ablehnen</button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </article>

              <article className="dashboard-card" id="benachrichtigungen">
                <div className="card-heading"><h3>🔔 Benachrichtigungen</h3><span>{unreadCount}</span></div>
                {notifications.length === 0 ? <p className="dashboard-empty">Keine neuen Nachrichten.</p> : (
                  <div className="notification-list">
                    {notifications.slice(0, 8).map((notification) => (
                      <button className={`notification-row ${notification.is_read ? 'is-read' : ''}`} type="button" key={notification.id} onClick={() => markNotificationRead(notification)}>
                        <strong>{notification.title}</strong>
                        <span>{notification.message}</span>
                      </button>
                    ))}
                  </div>
                )}
              </article>
            </div>
          </section>
        )}
          </>
        )}

        {isChefRoute && (
          <section className="chef-route-section container" aria-labelledby="chef-route-title">
            {!user && (
              <div className="chef-route-card">
                <div className="section-eyebrow">GESCHÜTZTER CHEF-BEREICH <span>✳</span></div>
                <h1 id="chef-route-title">Chef-Zugang</h1>
                <p>Diese Seite ist nur über den manuellen Link <strong>/chef</strong> erreichbar. Melde dich mit einem autorisierten Google-Konto an.</p>
                <button className="header-button" type="button" onClick={() => setLoginOpen(true)}>Mit Google anmelden ↗</button>
                {DEMO_MODE && <small>Der Demo-Zugang ist nur für Kunden verfügbar.</small>}
              </div>
            )}
            {user && !isChef && (
              <div className="chef-route-card">
                <div className="section-eyebrow">ZUGRIFF VERWEIGERT <span>✳</span></div>
                <h1 id="chef-route-title">Kein Chef-Zugang</h1>
                <p>Dieses Konto ist nicht als autorisierter Chef registriert.</p>
                <div className="chef-route-actions">
                  <a className="button button-primary" href="/">Zur Startseite</a>
                  <button className="button button-quiet" type="button" onClick={logout}>Abmelden</button>
                </div>
              </div>
            )}
            {user && isChef && (
              <section className="dashboard-section chef-admin-dashboard" id="chef-dashboard">
                <div className="chef-admin-layout">
                  <aside className="chef-sidebar">
                    <div className="chef-sidebar-brand">
                      <span className="chef-sidebar-icon">👨‍🍳</span>
                      <div><strong>Mamimo</strong><small>Chef-Konsole</small></div>
                    </div>
                    <nav className="chef-sidebar-nav" aria-label="Chef-Navigation">
                      <a className="is-active" href="#chef-overview">Übersicht</a>
                      <a href="#chef-orders">Bestellungen <span>{chefOrderStats.pending}</span></a>
                      <a href="#chef-gift-cards">Geschenkkarten</a>
                      <a href="#chef-notifications">Benachrichtigungen {unreadCount > 0 && <span>{unreadCount}</span>}</a>
                    </nav>
                    <div className="chef-sidebar-user">
                      <span className="chef-user-avatar">{firstName.slice(0, 1).toUpperCase()}</span>
                      <div><strong>{firstName}</strong><small>Autorisiertes Konto</small></div>
                    </div>
                  </aside>

                  <div className="chef-admin-content">
                    <header className="chef-admin-header" id="chef-overview">
                      <div>
                        <div className="section-eyebrow">GESCHÜTZTER CHEF-BEREICH <span>✳</span></div>
                        <h1>Guten Morgen, {firstName}!</h1>
                        <p>Hier behältst du Bestellungen, Geschenkkarten und Nachrichten im Blick.</p>
                      </div>
                      <div className="chef-header-actions">
                        <span className="chef-online"><i /> Bereit zum Kochen</span>
                        <button type="button" className="dashboard-refresh" onClick={loadDashboard}>Aktualisieren ↻</button>
                      </div>
                    </header>

                    {message && <div className="notice notice-success">{message}</div>}
                    {error && <div className="notice notice-error">{error}</div>}

                    <div className="chef-stat-grid" aria-label="Bestellübersicht">
                      <article className="chef-stat-card stat-pending-card">
                        <span className="chef-stat-icon">⏳</span>
                        <div><small>Warten auf Bestätigung</small><strong>{chefOrderStats.pending}</strong><span>offene Bestellung(en)</span></div>
                      </article>
                      <article className="chef-stat-card">
                        <span className="chef-stat-icon">📦</span>
                        <div><small>Alle Bestellungen</small><strong>{chefOrderStats.all}</strong><span>{chefOrderStats.meals} Mahlzeit(en) insgesamt</span></div>
                      </article>
                      <article className="chef-stat-card">
                        <span className="chef-stat-icon">✅</span>
                        <div><small>Bestätigt</small><strong>{chefOrderStats.confirmed}</strong><span>bereit für die Küche</span></div>
                      </article>
                      <article className="chef-stat-card">
                        <span className="chef-stat-icon">🎁</span>
                        <div><small>Aktive Geschenkkarten</small><strong>{giftCards.filter((card) => card.is_redeemable).length}</strong><span>{giftCards.length} Karte(n) verwaltet</span></div>
                      </article>
                    </div>

                    <section className="admin-panel chef-orders-panel" id="chef-orders" aria-labelledby="chef-orders-title">
                      <div className="admin-panel-header">
                        <div><h2 id="chef-orders-title">Bestellungen</h2><p>Prüfe neue Bestellungen und bestätige sie direkt.</p></div>
                        <span className="panel-count">{visibleChefOrders.length} angezeigt</span>
                      </div>
                      <div className="chef-order-toolbar">
                        <label className="chef-search">
                          <span aria-hidden="true">⌕</span>
                          <input value={chefOrderSearch} onChange={(event) => setChefOrderSearch(event.target.value)} placeholder="Kunde, Gericht oder Bestellnummer suchen ..." aria-label="Bestellungen durchsuchen" />
                        </label>
                        <div className="chef-filter-tabs" role="group" aria-label="Bestellungen filtern">
                          {[
                            ['all', `Alle (${chefOrderStats.all})`],
                            ['pending', `Offen (${chefOrderStats.pending})`],
                            ['confirmed', `Bestätigt (${chefOrderStats.confirmed})`],
                            ['declined', `Abgelehnt (${chefOrderStats.declined})`],
                          ].map(([filter, label]) => (
                            <button className={chefOrderFilter === filter ? 'is-active' : ''} type="button" key={filter} onClick={() => setChefOrderFilter(filter)}>{label}</button>
                          ))}
                        </div>
                      </div>

                      <div className="chef-order-table">
                        <div className="chef-table-row chef-table-head">
                          <span>BESTELLUNG</span><span>KUNDE</span><span>GERICHT</span><span>UMFANG</span><span>STATUS</span><span />
                        </div>
                        {visibleChefOrders.length === 0 ? (
                          <div className="chef-table-empty"><span>📋</span><strong>Keine passenden Bestellungen</strong><small>Neue Bestellungen erscheinen hier automatisch.</small></div>
                        ) : visibleChefOrders.map((order) => {
                          const customer = order.customer || {};
                          const customerName = [customer.first_name, customer.last_name].filter(Boolean).join(' ') || customer.email || 'Unbekannter Kunde';
                          return (
                            <div className="chef-table-row" key={order.id}>
                              <div className="chef-order-number"><strong>#{order.id}</strong><small>{formatDate(order.created_at)}</small></div>
                              <div className="chef-customer-cell"><strong>{customerName}</strong><small>{customer.email || 'Keine E-Mail'}</small></div>
                              <div className="chef-meal-cell"><span>{order.meal_emoji || '🍽️'}</span><strong>{order.meal_name || 'Gericht'}</strong></div>
                              <div className="chef-scope-cell"><strong>{order.meals_count} ×</strong><small>{order.people_count} Person(en)</small></div>
                              <div className="chef-status-cell">
                                <span className={`status status-${order.status}`}>{statusLabel(order.status)}</span>
                                {order.fulfillment_at && <small>{formatDate(order.fulfillment_at)}</small>}
                              </div>
                              {order.status === 'pending' ? (
                                <div className="chef-row-actions">
                                  <label className="chef-fulfillment-field">
                                    <span>Termin festlegen</span>
                                    <input
                                      type="datetime-local"
                                      min={getLocalDateTimeValue()}
                                      value={fulfillmentDrafts[order.id] || ''}
                                      onChange={(event) => setFulfillmentDrafts((current) => ({ ...current, [order.id]: event.target.value }))}
                                      aria-label={`Voraussichtlicher Termin für Bestellung ${order.id}`}
                                    />
                                  </label>
                                  <div className="chef-decision-buttons">
                                    <button className="confirm-action" type="button" onClick={() => decideOrder(order, 'confirm')} aria-label={`Bestellung ${order.id} bestätigen`}>✓</button>
                                    <button className="decline-action" type="button" onClick={() => decideOrder(order, 'decline')} aria-label={`Bestellung ${order.id} ablehnen`}>×</button>
                                  </div>
                                </div>
                              ) : <span className="chef-row-complete">—</span>}
                            </div>
                          );
                        })}
                      </div>
                    </section>

                    <div className="chef-admin-lower-grid">
                      <section className="admin-panel" id="chef-gift-cards" aria-labelledby="chef-gift-title">
                        <div className="admin-panel-header">
                          <div><h2 id="chef-gift-title">Geschenkkarten</h2><p>Neue Karten mit Limits für Mahlzeiten und Personen ausstellen.</p></div>
                          <span className="panel-icon">🎁</span>
                        </div>
                        <form className="dashboard-form chef-gift-form" onSubmit={generateGiftCards}>
                          <label>Anzahl<input name="quantity" type="number" min="1" max="100" value={giftCardForm.quantity} onChange={updateGiftCardField} /></label>
                          <label>Gerichte pro Karte<input name="meals_total" type="number" min="1" value={giftCardForm.meals_total} onChange={updateGiftCardField} /></label>
                          <label>Personen pro Karte<input name="people_limit" type="number" min="1" value={giftCardForm.people_limit} onChange={updateGiftCardField} /></label>
                          <label>Gültig bis<input name="expires_at" type="date" value={giftCardForm.expires_at} onChange={updateGiftCardField} /></label>
                          <button className="header-button" type="submit">Karten generieren ↗</button>
                        </form>
                        <div className="admin-subheading"><strong>Zuletzt erstellt</strong><span>{giftCards.length} insgesamt</span></div>
                        <div className="gift-card-list">
                          {giftCards.slice(0, 6).map((card) => (
                            <article className={`gift-card-preview ${card.active ? '' : 'is-disabled'}`} key={card.id}>
                              <div className="gift-card-topline">
                                <div className="gift-card-logo">mami<span>mo</span></div>
                                <span>{card.active ? (card.is_redeemable ? 'AKTIV' : 'NICHT VERFÜGBAR') : 'DEAKTIVIERT'}</span>
                              </div>
                              <div className="gift-card-message">Für einen Lieblingsmenschen<br /><strong>mit Liebe gekocht.</strong></div>
                              <div className="gift-card-code-label">DEIN GESCHENKKARTEN-CODE</div>
                              <div className="gift-card-code">{card.code}</div>
                              <div className="gift-card-details">
                                <span><strong>{card.remaining_meals}/{card.meals_total}</strong> Mahlzeit(en)</span>
                                <span><strong>{card.remaining_people}/{card.people_limit}</strong> Person(en)</span>
                                <span>{card.expires_at ? `Bis ${formatDate(card.expires_at).split(',')[0]}` : 'Ohne Ablauf'}</span>
                              </div>
                              <div className="gift-card-actions">
                                <button type="button" onClick={() => copyGiftCardCode(card)}>Code kopieren</button>
                                <button type="button" onClick={() => shareGiftCard(card)}>Teilen ↗</button>
                              </div>
                              <div className="gift-card-management">
                                <span>{card.claimed_by ? `Besitz: ${card.claimed_by.first_name || card.claimed_by.email}` : 'Noch nicht eingelöst'} · {card.meals_used} Mahlzeit(en) verwendet</span>
                                <div>
                                  <button type="button" onClick={() => startEditingGiftCard(card)} disabled={giftCardActionId === card.id}>Bearbeiten</button>
                                  <button type="button" onClick={() => toggleGiftCard(card)} disabled={giftCardActionId === card.id}>{card.active ? 'Deaktivieren' : 'Aktivieren'}</button>
                                  <button className="danger-action" type="button" onClick={() => deleteGiftCard(card)} disabled={giftCardActionId === card.id}>Löschen</button>
                                </div>
                              </div>
                              {editingGiftCard?.id === card.id && (
                                <form className="gift-card-edit-form" onSubmit={saveGiftCard}>
                                  <div className="gift-card-edit-fields">
                                    <label>Gerichte gesamt<input name="meals_total" type="number" min={card.meals_used || 1} value={editingGiftCard.meals_total} onChange={updateEditingGiftCardField} /></label>
                                    <label>Personen gesamt<input name="people_limit" type="number" min={card.people_used || 1} value={editingGiftCard.people_limit} onChange={updateEditingGiftCardField} /></label>
                                    <label>Gültig bis<input name="expires_at" type="date" value={editingGiftCard.expires_at} onChange={updateEditingGiftCardField} /></label>
                                  </div>
                                  <label className="gift-card-active-toggle"><input name="active" type="checkbox" checked={editingGiftCard.active} onChange={updateEditingGiftCardField} /> Karte aktiv</label>
                                  <div className="gift-card-edit-actions">
                                    <button type="submit" disabled={giftCardActionId === card.id}>Speichern</button>
                                    <button type="button" onClick={() => setEditingGiftCard(null)}>Abbrechen</button>
                                  </div>
                                </form>
                              )}
                            </article>
                          ))}
                          {giftCards.length === 0 && <p className="dashboard-empty">Noch keine Geschenkkarten erstellt.</p>}
                        </div>
                      </section>

                      <section className="admin-panel" id="chef-notifications" aria-labelledby="chef-notifications-title">
                        <div className="admin-panel-header">
                          <div><h2 id="chef-notifications-title">Benachrichtigungen</h2><p>Wichtige Aktivitäten aus dem System.</p></div>
                          <button className="panel-text-action" type="button" onClick={markAllNotificationsRead}>Alle gelesen</button>
                        </div>
                        {notifications.length === 0 ? <p className="dashboard-empty">Keine neuen Nachrichten.</p> : (
                          <div className="notification-list">
                            {notifications.slice(0, 7).map((notification) => (
                              <button className={`notification-row ${notification.is_read ? 'is-read' : ''}`} type="button" key={notification.id} onClick={() => markNotificationRead(notification)}>
                                <span className="notification-dot" />
                                <span><strong>{notification.title}</strong><small>{notification.message}</small><em>{formatDate(notification.created_at)}</em></span>
                              </button>
                            ))}
                          </div>
                        )}
                      </section>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </section>
        )}
      </main>

      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        {isChefRoute ? (
          <>
            <a href="/" className="mobile-nav-item"><span>⌂</span><small>Start</small></a>
            {user ? (
              <>
                <a href="#chef-orders" className="mobile-nav-item is-active"><span>▤</span><small>Bestellungen</small></a>
                <a href="#chef-gift-cards" className="mobile-nav-item"><span>🎁</span><small>Karten</small></a>
                <a href="#chef-notifications" className="mobile-nav-item"><span>♢</span><small>Inbox</small></a>
              </>
            ) : (
              <>
                <button className="mobile-nav-item" type="button" onClick={() => setLoginOpen(true)}><span>↪</span><small>Anmelden</small></button>
                <a href="/" className="mobile-nav-item"><span>🍽</span><small>Menü</small></a>
                <a href="/" className="mobile-nav-item"><span>?</span><small>Hilfe</small></a>
              </>
            )}
          </>
        ) : (
          <>
            <a href="#top" className="mobile-nav-item is-active"><span>⌂</span><small>Start</small></a>
            <a href="#speisekarte" className="mobile-nav-item"><span>🍽</span><small>Menü</small></a>
            {user ? (
              <>
                <a href="#konto" className="mobile-nav-item"><span>♙</span><small>Konto</small></a>
                <button className="mobile-nav-item" type="button" onClick={() => scrollToSection('benachrichtigungen')}><span>🔔{unreadCount > 0 && <b>{unreadCount}</b>}</span><small>Inbox</small></button>
              </>
            ) : (
              <>
                <button className="mobile-nav-item" type="button" onClick={() => setLoginOpen(true)}><span>♙</span><small>Anmelden</small></button>
                <a href="#so-gehts" className="mobile-nav-item"><span>?</span><small>Info</small></a>
              </>
            )}
          </>
        )}
      </nav>

      <footer className="footer container">
        <div className="footer-brand">mami<span>mo</span><img className="footer-mark" src={brandMark} alt="" aria-hidden="true" /></div>
        <span>Mit ganz viel Liebe und einem kleinen Augenzwinkern gemacht. ♥</span>
        <span>© Mamimo · Spaß-Demo</span>
        <button className="terms-link" type="button" onClick={openTerms}>Nutzungsbedingungen &amp; Testhinweis</button>
      </footer>
      <details className="photo-credits container" id="bildnachweise">
        <summary>Bildnachweise und Fotoquellen <span aria-hidden="true">↗</span></summary>
        <p>Die Speisekarte verwendet echte Beispielfotos aus externen Quellen. Wenn ein Bild nicht geladen werden kann, erscheint ein kleines Symbol statt eines Fotos. Die Online-Bilder benötigen Internetzugang.</p>
        <ul>
          <li><a href="https://commons.wikimedia.org/wiki/File:%D9%83%D8%A8%D8%A9%20%D9%85%D8%B4%D9%88%D9%8A%D8%A9.jpg" target="_blank" rel="noopener noreferrer">Gegrillte Kibbeh</a> · HusseinoK · CC BY-SA 4.0</li>
          <li><a href="https://commons.wikimedia.org/wiki/File:%D9%83%D8%A8%D8%A9%20%D9%85%D9%82%D9%84%D9%8A%D8%A9.jpg" target="_blank" rel="noopener noreferrer">Frittierte Kibbeh</a> · Saraabdallat · CC BY-SA 4.0</li>
          <li><a href="https://commons.wikimedia.org/wiki/File:Dawal%20%28Grape%20Leaves%29.jpg" target="_blank" rel="noopener noreferrer">Gefüllte Weinblätter</a> · Mervat Salman · CC BY-SA 4.0</li>
          <li><a href="https://commons.wikimedia.org/wiki/File:Arabic%20MixedGrill.JPG" target="_blank" rel="noopener noreferrer">Gemischter Grillteller</a> · Jpatokal · CC BY-SA 3.0</li>
          <li><a href="https://commons.wikimedia.org/wiki/File:MyPlate%20gov%20Cultural%20Food%20%2820241025-USDA-FNS-UNK-0027%29.jpg" target="_blank" rel="noopener noreferrer">Freekeh mit Lamm</a> · USDAgov · Public Domain</li>
          <li><a href="https://www.bucataras.ro/retete/freekeh-cu-pui-37687.html" target="_blank" rel="noopener noreferrer">Freekeh mit Hähnchen</a> · Bucataras.ro · © Quelle – nur für die private Demo</li>
          <li><a href="https://commons.wikimedia.org/wiki/File:Mahshi.jpg" target="_blank" rel="noopener noreferrer">Gefülltes Gemüse</a> · Aseel zm · CC BY-SA 4.0</li>
          <li><a href="https://commons.wikimedia.org/wiki/File:Bulgur%20pilav%C4%B1%20from%20Turkey.jpg" target="_blank" rel="noopener noreferrer">Bulgur-Pilaw</a> · E4024 · CC BY-SA 3.0</li>
          <li><a href="https://commons.wikimedia.org/wiki/File:%D9%83%D8%A8%D8%B3%D8%A9.jpg" target="_blank" rel="noopener noreferrer">Kabsa</a> · Saraabdallat · CC BY-SA 4.0</li>
          <li><a href="https://commons.wikimedia.org/wiki/File:Maqluba.jpg" target="_blank" rel="noopener noreferrer">Maqluba</a> · Basel15 · CC BY-SA 3.0</li>
          <li><a href="https://commons.wikimedia.org/wiki/File:Falafel%20balls.jpg" target="_blank" rel="noopener noreferrer">Falafel</a> · Wikimedia Commons · CC BY 2.0</li>
          <li><a href="https://falasteenifoodie.com/chicken-fatteh/" target="_blank" rel="noopener noreferrer">Hähnchen-Fatteh</a> · FalasteeniFoodie · © Quelle – nur für die private Demo</li>
          <li><a href="https://commons.wikimedia.org/wiki/File:French%20Fries%20on%20plate.JPG" target="_blank" rel="noopener noreferrer">Pommes frites</a> · Ceeseven · CC BY-SA 4.0</li>
          <li><a href="https://commons.wikimedia.org/wiki/File:Grilled%20salmon%20in%20restaurant.jpg" target="_blank" rel="noopener noreferrer">Lachsfilet</a> · exilexi · CC BY 4.0</li>
        </ul>
      </details>

      {loginOpen && (
        <div className="app-overlay" role="dialog" aria-modal="true" aria-labelledby="login-title">
          <button className="app-overlay-backdrop" type="button" aria-label="Fenster schließen" onClick={() => setLoginOpen(false)} />
          <div className="auth-card">
            <button className="modal-close" type="button" onClick={() => setLoginOpen(false)} aria-label="Schließen">×</button>
            <div className="modal-star">😊</div>
            <div className="modal-mini">WILLKOMMEN BEI MAMIMO</div>
            <h2 id="login-title">Komm, wir essen!</h2>
            <p>Melde dich an, damit wir deine Bestellung und deine Benachrichtigungen speichern können.</p>
            {isGoogleConfigured() && <div className="google-login" ref={googleButton} />}
            {!isGoogleConfigured() && <p className="auth-hint">Google Login ist noch nicht konfiguriert.</p>}
            {DEMO_MODE && (
              <div className="demo-login">
                <span>Oder direkt ausprobieren:</span>
                <div>
                  <button type="button" onClick={() => loginDemo('customer')}>Als Kunde testen</button>
                </div>
                <small>Der Chef-Zugang ist nur mit einem autorisierten Google-Konto möglich.</small>
              </div>
            )}
            {error && <div className="notice notice-error">{error}</div>}
          </div>
        </div>
      )}

      {termsOpen && (
        <div className="app-overlay terms-overlay" role="dialog" aria-modal="true" aria-labelledby="terms-title" aria-describedby="terms-description">
          {termsAccepted ? (
            <button className="app-overlay-backdrop" type="button" aria-label="Fenster schließen" onClick={() => setTermsOpen(false)} />
          ) : (
            <div className="app-overlay-backdrop" aria-hidden="true" />
          )}
          <div className="auth-card terms-card">
            {termsAccepted && (
              <button className="modal-close" type="button" onClick={() => setTermsOpen(false)} aria-label="Schließen">×</button>
            )}
            <div className="modal-star">🧪</div>
            <div className="modal-mini">WICHTIGER HINWEIS</div>
            <h2 id="terms-title">Nutzungsbedingungen &amp; Testversion</h2>
            <p id="terms-description" className="terms-lead">
              Mamimo ist eine öffentliche Demo und kein echter Restaurant- oder Bestellservice.
            </p>
            <ul className="terms-list">
              <li>Gerichte, Geschenkkarten, Bestellungen, Chef-Bestätigungen und Benachrichtigungen dienen nur zur Demonstration.</li>
              <li>Es gibt keine echte Lieferung, Reservierung, Zahlung oder Zubereitung. Geschenkkarten haben keinen Geldwert.</li>
              <li>Verwende bitte nur Testdaten und gib keine Passwörter, Zahlungsdaten oder anderen vertraulichen Daten ein.</li>
              <li>Die Demo kann jederzeit geändert, zurückgesetzt oder beendet werden. Es entstehen keine Ansprüche auf eine Leistung.</li>
            </ul>
            {!termsAccepted && (
              <label className="terms-consent">
                <input type="checkbox" checked={termsChecked} onChange={(event) => setTermsChecked(event.target.checked)} />
                <span>Ich habe den Hinweis gelesen und nutze Mamimo ausschließlich zu Testzwecken.</span>
              </label>
            )}
            <div className="terms-actions">
              {!termsAccepted ? (
                <button className="header-button modal-btn" type="button" disabled={!termsChecked} onClick={acceptTerms}>
                  Verstanden &amp; fortfahren
                </button>
              ) : (
                <button className="header-button modal-btn" type="button" onClick={() => setTermsOpen(false)}>
                  Schließen
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {previewOpen && (
        <div className="app-overlay" role="dialog" aria-modal="true" aria-labelledby="preview-title">
          <button className="app-overlay-backdrop" type="button" aria-label="Fenster schließen" onClick={() => setPreviewOpen(false)} />
          <div className="auth-card order-preview">
            <button className="modal-close" type="button" onClick={() => setPreviewOpen(false)} aria-label="Schließen">×</button>
            <div className="modal-star">🍽️</div>
            <div className="modal-mini">DEINE BESTELLUNG</div>
            <h2 id="preview-title">{selectedMeal?.name}</h2>
            <p>{selectedMeal?.description}</p>
            <div className="preview-choice">{selectedMeal?.emoji || '🍽️'} {getMealPresentation(selectedMeal || {}).subtitle}</div>
            <form className="dashboard-form order-form" onSubmit={submitOrder}>
              <label>Verwendete Geschenkkarte<input name="gift_card_code" value={voucherCard?.code || orderForm.gift_card_code} readOnly /></label>
              <div className="order-form-row">
                <label>Mahlzeiten<input name="meals_count" type="number" min="1" value={orderForm.meals_count} onChange={updateOrderField} /></label>
                <label>Personen<input name="people_count" type="number" min="1" value={orderForm.people_count} onChange={updateOrderField} /></label>
              </div>
              <label>Notiz für den Chef (optional)<textarea name="note" rows="2" value={orderForm.note} onChange={updateOrderField} /></label>
              <p className="modal-info">Deine Bestellung wird erst nach der Bestätigung durch den Chef zubereitet.</p>
              {error && <div className="notice notice-error">{error}</div>}
              <button className="header-button modal-btn" type="submit" disabled={submitting}>
                {submitting ? 'Wird gesendet ...' : 'Bestellung senden ↗'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
