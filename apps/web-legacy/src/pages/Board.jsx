import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { io } from 'socket.io-client';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';
import { boardStateApi } from '../api/boardState';
import { campaignsApi } from '../api/campaigns';
import { sessionsApi } from '../api/sessions';
import { campaignCharactersApi } from '../api/campaignCharacters';
import { scenesApi } from '../api/scenes';

const SOCKET_URL = import.meta.env.VITE_BOARD_SOCKET_URL || 'http://localhost:4000';

const DEFAULT_STATE = {
  map_url: '',
  grid: { size: 50, visible: true },
  tokens: [],
  fog_of_war: [],
  markers: [],
  initiative: [],
  round: 1,
};

const MIN_SCALE = 0.15;
const MAX_SCALE = 5;

export function Board() {
  const { campaignId, sessionId } = useParams();
  const toast = useToast();
  const { user } = useAuth();

  const [campaign, setCampaign] = useState(null);
  const [session, setSession] = useState(null);
  const [attendees, setAttendees] = useState([]);
  const [state, setState] = useState(DEFAULT_STATE);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);   // save manual (sessão agendada)
  const [autoSaveStatus, setAutoSaveStatus] = useState(null); // null | 'saving' | 'saved'
  const [isDirty, setIsDirty] = useState(false);  // true enquanto há mudanças não salvas
  const [starting, setStarting] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [uploadingMap, setUploadingMap] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [charsMap, setCharsMap] = useState({}); // { [id]: campaignChar }
  const [tokenTooltip, setTokenTooltip] = useState(null); // { name, sub, portrait, hp, maxHp, x, y }
  const [importedMaps, setImportedMaps] = useState([]);
  const [scenes, setScenes] = useState([]);
  const [activeScene, setActiveScene] = useState(null);
  const [importedCreatures, setImportedCreatures] = useState([]);
  const [newSceneName, setNewSceneName] = useState('');
  const [creatingScene, setCreatingScene] = useState(false);
  const [editingSceneId, setEditingSceneId] = useState(null);
  const [editingSceneName, setEditingSceneName] = useState('');
  const [mapPopoverId, setMapPopoverId] = useState(null); // import_id do mapa com popover aberto
  const [tokenContextMenu, setTokenContextMenu] = useState(null); // { token, x, y }
  const [mapConfigs, setMapConfigs] = useState({});   // { [import_id]: { grid_type, cell_size_px } }
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [localRoll, setLocalRoll] = useState(null); // { sides, result } — overlay central, só local
  const [rollingDie, setRollingDie] = useState(null); // sides — triggers pulse CSS class
  const [sidebarWidth, setSidebarWidth] = useState(220);  // largura da sidebar esquerda em px
  const localRollTimerRef = useRef(null);   // timeout do overlay local
  const sidebarResizeRef = useRef(null);   // { startX, startWidth } durante drag
  const chatEndRef = useRef(null);
  const mapFileRef = useRef(null);

  // socket
  const socketRef = useRef(null);

  // auto-save
  const stateRef = useRef(DEFAULT_STATE); // sempre aponta para o state mais recente
  const autoSaveTimer = useRef(null);
  const sessionRef = useRef(null);          // espelho de session para closures
  const versionRef = useRef(0);             // versão mais recente carregada (HTTP ou socket)
  const isOwnerRef = useRef(false);         // espelho de isOwner para closures do socket
  const isDirtyRef = useRef(false);         // só true quando GM faz mudança local (não via socket)

  // drag de token
  const draggingRef = useRef(null); // { tokenId, startMouseX, startMouseY, origX, origY, gridSize }
  const [dragPos, setDragPos] = useState(null); // { tokenId, px, py }
  const dragEmitTimer = useRef(null); // throttle de token:move ao vivo

  // pan / zoom — manipulação direta do DOM para não re-renderizar a cada frame
  const canvasRef = useRef(null);
  const mapContainerRef = useRef(null);
  const viewRef = useRef({ x: 0, y: 0, scale: 1 });
  const isPanningRef = useRef(null); // { mouseX, mouseY } quando em panning

  const applyTransform = () => {
    if (!mapContainerRef.current) return;
    const { x, y, scale } = viewRef.current;
    mapContainerRef.current.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  };

  const handleSidebarResizeStart = (e) => {
    e.preventDefault();
    sidebarResizeRef.current = { startX: e.clientX, startWidth: sidebarWidth };
    const onMove = (ev) => {
      const delta = ev.clientX - sidebarResizeRef.current.startX;
      const next = Math.min(420, Math.max(160, sidebarResizeRef.current.startWidth + delta));
      setSidebarWidth(next);
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      sidebarResizeRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  useEffect(() => {
    Promise.all([
      campaignsApi.get(campaignId),
      sessionsApi.get(campaignId, sessionId),
      boardStateApi.get(campaignId, sessionId).catch(err => {
        if (err?.response?.status === 404) return { data: { state: {}, version: 0 } };
        throw err;
      }),
      campaignCharactersApi.list(campaignId).catch(() => ({ data: [] })),
    ]).then(([campRes, sessRes, boardRes, charsRes]) => {
      campaignsApi.listImports(campRes.data.id || campaignId)
        .then(res => {
          const all = res.data || [];
          setImportedMaps(all.filter(e => e.content_type === 'map'));
        })
        .catch(() => { }); // silencioso — mapas da biblioteca são opcionais

      // Buscar cenas da sessão
      scenesApi.list(campaignId, sessionId)
        .then(res => {
          const list = res.data || [];
          setScenes(list);
          const active = list.find(s => s.is_active) || null;
          setActiveScene(active);
          if (active) {
            const patch = {};
            // Mapa: usa o da cena como fonte canônica (mantido em sincronia pelo handleActivateScene/handleMapUpload)
            if (active.map?.image_url) patch.map_url = active.map.image_url;
            // Tokens: só usa os da cena se board_states nunca foi salvo (sessão virgem).
            // Se version > 0, board_states tem posições mais recentes (auto-save + persist no disconnect)
            // e scene.tokens ficaria desatualizado (só sincroniza na troca de cena).
            const boardNeverSaved = (boardRes.data.version ?? 0) === 0;
            if (boardNeverSaved && active.tokens?.length) {
              patch.tokens = active.tokens.map(t => ({
                id: t.token_id || t.id,
                label: t.label || '?',
                x: t.position?.x ?? t.x ?? 0,
                y: t.position?.y ?? t.y ?? 0,
                color: t.type === 'player' ? 'var(--gold)' : 'var(--red, #c0392b)',
                size: t.size || 1,
                type: t.type,
                import_id: t.import_id,
                character_id: t.character_id,
              }));
            }
            if (Object.keys(patch).length) updateState(patch);
          }
        })
        .catch(() => { });

      // Buscar criaturas importadas da campanha (Grimório)
      campaignsApi.listImports(campRes.data.id || campaignId)
        .then(res => {
          const all = res.data || [];
          setImportedCreatures(all.filter(e => e.content_type === 'creature'));
        })
        .catch(() => { });
      setCampaign(campRes.data);
      setSession(sessRes.data);
      setIsOwner(campRes.data.is_owner);
      setAttendees(sessRes.data.attendees || []);

      const map = {};
      (charsRes.data || []).forEach(c => { map[c.id] = c; });
      setCharsMap(map);

      if (boardRes.data.state && Object.keys(boardRes.data.state).length > 0) {
        const loaded = { ...DEFAULT_STATE, ...boardRes.data.state };
        if (sessRes.data.status === 'active') {
          loaded.tokens = loaded.tokens.filter(t => !t.isTest);
        }
        setState(loaded);
      }
      setVersion(boardRes.data.version);

      // Auto-join silently if session is active
      if (sessRes.data.status === 'active') {
        sessionsApi.join(campaignId, sessionId)
          .then(res => setAttendees(res.data.attendees || []))
          .catch(err => console.log('join_session silenced:', err));
      }
    }).catch(() => {
      toast.error('Erro', 'Não foi possível carregar o tabuleiro.');
    }).finally(() => setLoading(false));
  }, [campaignId, sessionId]);

  // Mantém refs sincronizados para uso em closures / callbacks
  useEffect(() => { stateRef.current = state; }, [state]);
  useEffect(() => { sessionRef.current = session; }, [session]);
  useEffect(() => { versionRef.current = version; }, [version]);
  useEffect(() => { isOwnerRef.current = isOwner; }, [isOwner]);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // ── Auto-save: só dispara quando GM faz mudança local (isDirtyRef) ──
  // Mudanças vindas de socket (token:moved, state:patched, state:synced) NÃO marcam dirty.
  useEffect(() => {
    if (!isOwner) return;
    if (sessionRef.current?.status !== 'active') return;
    if (!isDirtyRef.current) return;

    setAutoSaveStatus('saving');
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);

    autoSaveTimer.current = setTimeout(async () => {
      if (!isDirtyRef.current) return; // pode ter sido resetado enquanto esperava
      isDirtyRef.current = false;
      setIsDirty(false);
      const snapshot = stateRef.current;
      try {
        const res = await boardStateApi.save(campaignId, sessionId, snapshot);
        setVersion(res.data.version);
        setAutoSaveStatus('saved');
        if (socketRef.current?.connected) {
          socketRef.current.emit('state:push', { state: snapshot, version: res.data.version });
        }
        setTimeout(() => setAutoSaveStatus(null), 2000);
      } catch (err) {
        console.error('[auto-save] falhou:', err);
        setAutoSaveStatus(null);
      }
    }, 1500);

    return () => clearTimeout(autoSaveTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, isOwner, campaignId, sessionId]);

  // ── Socket setup ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!sessionId || !campaignId || !user) return;

    const token = localStorage.getItem('scrollforge_token');
    const socket = io(SOCKET_URL, { auth: { token } });
    socketRef.current = socket;

    socket.emit('join_session', { sessionId, campaignId, username: user?.username });

    // Full state snapshot sent by server on join (or after GM state:push)
    socket.on('state:init', ({ state: incoming, version: v }) => {
      if (v >= versionRef.current) {
        // Estado do servidor é igual ou mais novo — usa ele
        const merged = { ...DEFAULT_STATE, ...incoming };
        merged.tokens = merged.tokens.filter(t => !t.isTest);
        setState(merged);
        setVersion(v);
      } else {
        // Estado do HTTP é mais novo — sincroniza o servidor com o que temos
        // (apenas o mestre pode fazer state:push)
        if (isOwnerRef.current && socketRef.current?.connected) {
          socketRef.current.emit('state:push', {
            state: stateRef.current,
            version: versionRef.current,
          });
        }
      }
    });

    // A specific token was moved by the GM
    socket.on('token:moved', ({ tokenId, x, y, movedBy }) => {
      // Ignora se veio do próprio usuário (já aplicado localmente via drag)
      if (movedBy === user?.id) return;
      setState(s => ({
        ...s,
        tokens: s.tokens.map(t => t.id === tokenId ? { ...t, x, y } : t),
      }));
    });

    // Partial state change broadcast by GM (round, grid, initiative…)
    socket.on('state:patched', ({ patch, from }) => {
      // Ignora se veio do próprio usuário (já aplicado localmente via updateState)
      if (from === user?.id) return;
      setState(s => ({ ...s, ...patch }));
    });

    // GM saved to Rails API and pushed a fresh full state
    socket.on('state:synced', ({ state: incoming, version: v, fromUserId }) => {
      // Ignora se veio do próprio usuário (não sobrescreve mudanças locais feitas após o snapshot)
      if (fromUserId === user?.id) return;
      setState({ ...DEFAULT_STATE, ...incoming });
      if (v != null) setVersion(v);
    });

    socket.on('chat:receive', (msg) => {
      setChatMessages(prev => [...prev, msg]);
    });

    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));
    socket.on('connect_error', (err) => {
      console.warn('[socket] connect error:', err.message);
      setSocketConnected(false);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setSocketConnected(false);
    };
  }, [sessionId, campaignId, user]);

  // wheel event precisa de { passive: false } para chamar preventDefault
  // depende de `loading` para garantir que o canvas já está no DOM
  useEffect(() => {
    if (loading) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const prev = viewRef.current;
      const newScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, prev.scale * factor));
      const mapX = (mouseX - prev.x) / prev.scale;
      const mapY = (mouseY - prev.y) / prev.scale;
      viewRef.current = {
        scale: newScale,
        x: mouseX - mapX * newScale,
        y: mouseY - mapY * newScale,
      };
      applyTransform();
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [loading]);

  // pan
  const handleCanvasMouseDown = useCallback((e) => {
    if (tokenContextMenu) { setTokenContextMenu(null); return; }
    if (e.target.closest('.board-token')) return; // token drag tem prioridade
    if (e.button !== 0) return;
    isPanningRef.current = { mouseX: e.clientX, mouseY: e.clientY };
    if (canvasRef.current) canvasRef.current.style.cursor = 'grabbing';
    e.preventDefault();
  }, []);

  const handleCanvasMouseMove = useCallback((e) => {
    // pan
    if (isPanningRef.current) {
      const dx = e.clientX - isPanningRef.current.mouseX;
      const dy = e.clientY - isPanningRef.current.mouseY;
      isPanningRef.current = { mouseX: e.clientX, mouseY: e.clientY };
      viewRef.current = { ...viewRef.current, x: viewRef.current.x + dx, y: viewRef.current.y + dy };
      applyTransform();
    }
    // drag de token
    const d = draggingRef.current;
    if (d) {
      const scale = viewRef.current.scale;
      const px = d.origX * d.gridSize + (e.clientX - d.startMouseX) / scale;
      const py = d.origY * d.gridSize + (e.clientY - d.startMouseY) / scale;
      setDragPos({ tokenId: d.tokenId, px, py });

      // Emite posição ao vivo com throttle de 40ms para outros clientes
      if (socketRef.current?.connected) {
        const now = Date.now();
        if (!dragEmitTimer.current || now - dragEmitTimer.current >= 40) {
          dragEmitTimer.current = now;
          const liveX = Math.max(0, Math.round(px / d.gridSize));
          const liveY = Math.max(0, Math.round(py / d.gridSize));
          socketRef.current.emit('token:move', { tokenId: d.tokenId, x: liveX, y: liveY });
        }
      }
    }
  }, []);

  const handleCanvasMouseUp = useCallback(() => {
    // fim do pan
    if (isPanningRef.current) {
      isPanningRef.current = null;
      if (canvasRef.current) canvasRef.current.style.cursor = 'grab';
    }
    // fim do drag de token
    const d = draggingRef.current;
    if (!d) return;
    setDragPos(prev => {
      if (!prev) return null;
      const newX = Math.max(0, Math.round(prev.px / d.gridSize));
      const newY = Math.max(0, Math.round(prev.py / d.gridSize));
      isDirtyRef.current = true;
      setIsDirty(true);
      setState(s => ({
        ...s,
        tokens: s.tokens.map(t => t.id === d.tokenId ? { ...t, x: newX, y: newY } : t),
      }));
      // Emite posição final garantida (cancela throttle pendente)
      dragEmitTimer.current = null;
      if (socketRef.current?.connected) {
        socketRef.current.emit('token:move', { tokenId: d.tokenId, x: newX, y: newY });
      }
      return null;
    });
    draggingRef.current = null;
  }, []);

  const handleTokenMouseDown = useCallback((e, token, gridSize, canDrag) => {
    if (!canDrag) return;
    e.preventDefault();
    e.stopPropagation(); // não inicia pan
    draggingRef.current = {
      tokenId: token.id,
      startMouseX: e.clientX,
      startMouseY: e.clientY,
      origX: token.x,
      origY: token.y,
      gridSize,
    };
    setDragPos({ tokenId: token.id, px: token.x * gridSize, py: token.y * gridSize });
  }, [isOwner]);

  const sendChat = () => {
    const text = chatInput.trim();
    if (!text || !socketRef.current?.connected) return;
    socketRef.current.emit('chat:send', { type: 'message', text });
    setChatInput('');
  };

  const rollDice = (sides) => {
    if (!socketRef.current?.connected) return;
    const result = Math.floor(Math.random() * sides) + 1;
    socketRef.current.emit('chat:send', {
      type: 'roll',
      notation: `1d${sides}`,
      rolls: [result],
      total: result,
    });
    // Pulse animation on clicked button
    setRollingDie(sides);
    setTimeout(() => setRollingDie(null), 400);
    // Overlay central visível só localmente — cancela timer anterior para substituir
    if (localRollTimerRef.current) clearTimeout(localRollTimerRef.current);
    setLocalRoll({ sides, result, key: Date.now() });
    localRollTimerRef.current = setTimeout(() => setLocalRoll(null), 4000);
  };

  const updateState = (patch) => {
    isDirtyRef.current = true;
    setIsDirty(true);
    setState(prev => ({ ...prev, ...patch }));
    if (isOwner && socketRef.current?.connected) {
      socketRef.current.emit('state:patch', { patch });
    }
  };

  const toggleTestToken = () => {
    if (state.tokens.some(t => t.isTest)) {
      updateState({ tokens: state.tokens.filter(t => !t.isTest) });
    } else {
      updateState({ tokens: [...state.tokens, { id: '__test__', label: 'Teste', x: 1, y: 1, color: 'var(--gold)', isTest: true }] });
    }
  };

  const handleAddCharToken = useCallback((cc) => {
    if (state.tokens.some(t => t.character_id === cc.id)) return;
    // Coloca os tokens lado a lado horizontalmente a partir de (1,1)
    const charTokens = state.tokens.filter(t => t.character_id);
    const col = charTokens.length;
    const newToken = {
      id: `char_${cc.id}`,
      character_id: cc.id,
      label: cc.character_name,
      x: 1 + col,
      y: 1,
      color: 'var(--gold)',
    };
    updateState({ tokens: [...state.tokens, newToken] });
  }, [state.tokens]);

  const handleRemoveCharToken = useCallback((ccId) => {
    updateState({ tokens: state.tokens.filter(t => t.character_id !== ccId) });
  }, [state.tokens]);


  const handleCreateScene = async () => {
    if (!newSceneName.trim()) return;
    setCreatingScene(true);
    try {
      const res = await scenesApi.create(campaignId, sessionId, { name: newSceneName.trim() });
      const created = res.data;
      setScenes(prev => [...prev, created]);
      if (created.is_active) setActiveScene(created);
      setNewSceneName('');
    } catch (err) {
      toast.error('Erro', err.response?.data?.error || 'Não foi possível criar a cena.');
    } finally {
      setCreatingScene(false);
    }
  };

  // Converte um token de cena (com position:{x,y}) para o formato do board state (x, y diretos)
  const sceneToBoardToken = (t) => ({
    id: t.token_id || t.id,
    label: t.label || '?',
    x: t.position?.x ?? t.x ?? 0,
    y: t.position?.y ?? t.y ?? 0,
    color: t.type === 'player' ? 'var(--gold)' : 'var(--red, #c0392b)',
    size: t.size || 1,
    type: t.type,
    import_id: t.import_id,
    character_id: t.character_id,
    thumbnail_url: t.thumbnail_url,
    visible_to: t.visible_to,
  });

  const handleActivateScene = async (scene) => {
    if (scene.is_active) return;
    try {
      // 1. Salva posições atuais dos tokens de volta na cena ativa antes de trocar
      if (activeScene) {
        const syncedTokens = state.tokens
          .filter(t => !t.isTest)
          .map(t => ({
            token_id: t.id,
            type: t.type || 'creature',
            label: t.label,
            import_id: t.import_id,
            character_id: t.character_id,
            size: t.size || 1,
            visible_to: t.visible_to || 'all',
            thumbnail_url: t.thumbnail_url,
            position: { x: t.x ?? 0, y: t.y ?? 0 },
          }));
        await scenesApi.update(campaignId, sessionId, activeScene.id, {
          tokens: syncedTokens,
          map: { ...(activeScene.map || {}), image_url: state.map_url || '' },
        });
      }

      // 2. Ativa a nova cena (transfere tokens de jogadores via SceneActivationService)
      const res = await scenesApi.activate(campaignId, sessionId, scene.id);
      const activated = res.data;
      setScenes(prev => prev.map(s => ({ ...s, is_active: s.id === activated.id })));
      setActiveScene(activated);

      // 3. Carrega mapa e tokens da nova cena — sempre sobrescreve map_url
      updateState({
        map_url: activated.map?.image_url || '',
        tokens: (activated.tokens || []).map(sceneToBoardToken),
      });
    } catch (err) {
      toast.error('Erro', err.response?.data?.error || 'Não foi possível ativar a cena.');
    }
  };

  const handleRenameScene = async (scene) => {
    if (!editingSceneName.trim() || editingSceneName === scene.name) {
      setEditingSceneId(null);
      return;
    }
    try {
      const res = await scenesApi.update(campaignId, sessionId, scene.id, { name: editingSceneName.trim() });
      setScenes(prev => prev.map(s => s.id === scene.id ? res.data : s));
      if (scene.is_active) setActiveScene(res.data);
    } catch (err) {
      toast.error('Erro', 'Não foi possível renomear a cena.');
    } finally {
      setEditingSceneId(null);
    }
  };

  const handleDeleteScene = async (scene) => {
    if (!window.confirm(`Deletar a cena "${scene.name}"?`)) return;
    try {
      await scenesApi.delete(campaignId, sessionId, scene.id);
      setScenes(prev => prev.filter(s => s.id !== scene.id));
    } catch (err) {
      toast.error('Erro', err.response?.data?.errors?.[0] || err.response?.data?.error || 'Não foi possível deletar.');
    }
  };

  const handleSelectMap = async (map) => {
    if (!activeScene) return;
    const cfg = mapConfigs[map.import_id] || {};
    const mapData = {
      image_url:    map.image_url || map.thumbnail_url,
      image_key:    map.image_key || null,
      grid_type:    cfg.grid_type    || 'square',
      cell_size_px: cfg.cell_size_px || 70,
    };
    try {
      const res = await scenesApi.update(campaignId, sessionId, activeScene.id, { map: mapData });
      setActiveScene(res.data);
      setScenes(prev => prev.map(s => s.id === res.data.id ? res.data : s));
      updateState({ map_url: mapData.image_url });
    } catch (err) {
      toast.error('Erro', 'Não foi possível atualizar o mapa da cena.');
    }
  };

  const handleSaveMapConfig = async (map) => {
    if (!activeScene) return;
    const cfg = mapConfigs[map.import_id] || {};
    try {
      const current = activeScene.map || {};
      const res = await scenesApi.update(campaignId, sessionId, activeScene.id, {
        map: { ...current, ...cfg }
      });
      setActiveScene(res.data);
      setScenes(prev => prev.map(s => s.id === res.data.id ? res.data : s));
    } catch { /* silencioso */ }
    setMapPopoverId(null);
  };

  const handleAddCreatureToken = async (creature) => {
    if (!activeScene) {
      toast.error('Atenção', 'Nenhuma cena ativa.');
      return;
    }
    try {
      const res = await scenesApi.addToken(campaignId, sessionId, activeScene.id, {
        type: 'creature',
        import_id: creature.import_id || creature.content_id,
        label: creature.name,
        size: 1,
        visible_to: 'all',
        position: activeScene.spawn_point || { x: 0, y: 0 },
        thumbnail_url: creature.thumbnail_url || null,
      });
      const sceneToken = res.data;
      setActiveScene(prev => prev ? { ...prev, tokens: [...(prev.tokens || []), sceneToken] } : prev);
      // Adiciona imediatamente no board state para aparecer no canvas
      const boardToken = sceneToBoardToken(sceneToken);
      updateState({ tokens: [...state.tokens, boardToken] });
    } catch (err) {
      toast.error('Erro', 'Não foi possível adicionar o token.');
    }
  };

  const handleRemoveCreatureToken = useCallback(async (token) => {
    setTokenContextMenu(null);
    // Remove do board state imediatamente
    updateState({ tokens: state.tokens.filter(t => t.id !== token.id) });
    // Remove da cena persistida (token_id = token.id para tokens do grimório)
    if (activeScene && token.type === 'creature') {
      scenesApi.removeToken(campaignId, sessionId, activeScene.id, token.id).catch(() => { });
    }
  }, [state.tokens, activeScene, campaignId, sessionId]);

  const handleSave = useCallback(async () => {
    if (!isOwner) return;
    setSaving(true);
    isDirtyRef.current = false;
    setIsDirty(false);
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    try {
      const res = await boardStateApi.save(campaignId, sessionId, state);
      setVersion(res.data.version);
      toast.success('Salvo', 'Estado do tabuleiro salvo.');
      // Push saved state to all players so they see the persisted version
      if (socketRef.current?.connected) {
        socketRef.current.emit('state:push', { state, version: res.data.version });
      }
    } catch {
      toast.error('Erro', 'Não foi possível salvar o tabuleiro.');
    } finally {
      setSaving(false);
    }
  }, [campaignId, sessionId, state, isOwner]);

  const handleStartSession = useCallback(async () => {
    if (!isOwner) return;
    setStarting(true);
    try {
      const res = await sessionsApi.start(campaignId, sessionId);
      setSession(res.data);
      // Remove tokens de teste, mantém tokens de personagens posicionados
      const newTokens = state.tokens.filter(t => !t.isTest);
      const newState = { ...state, tokens: newTokens };
      isDirtyRef.current = false;
      setIsDirty(false);
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
      setState(newState);
      // Salva o estado (com tokens dos personagens) na API
      const saveRes = await boardStateApi.save(campaignId, sessionId, newState);
      setVersion(saveRes.data.version);
      // Envia o estado salvo para todos via socket
      if (socketRef.current?.connected) {
        socketRef.current.emit('state:push', { state: newState, version: saveRes.data.version });
      }
      toast.success('Sessão iniciada', 'A aventura começa!');
    } catch (err) {
      toast.error('Erro', err.response?.data?.error || 'Não foi possível iniciar a sessão.');
    } finally {
      setStarting(false);
    }
  }, [campaignId, sessionId, state, isOwner]);

  const handleMapUpload = useCallback(async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMap(true);
    try {
      const res = await boardStateApi.uploadMap(file);
      const url = res.data.url;
      updateState({ map_url: url });
      toast.success('Mapa carregado', 'Imagem enviada com sucesso.');
      // Persiste a URL do mapa na cena ativa (silencioso — o upload já foi bem-sucedido)
      if (activeScene) {
        scenesApi.update(campaignId, sessionId, activeScene.id, {
          map: { ...(activeScene.map || {}), image_url: url },
        }).then(sceneRes => {
          setActiveScene(sceneRes.data);
          setScenes(prev => prev.map(s => s.id === sceneRes.data.id ? sceneRes.data : s));
        }).catch(() => { });
      }
    } catch {
      toast.error('Erro', 'Não foi possível enviar o arquivo.');
    } finally {
      setUploadingMap(false);
      if (mapFileRef.current) mapFileRef.current.value = '';
    }
  }, [activeScene, campaignId, sessionId]);

  if (loading) {
    return (
      <div className="board-loading">
        <div className="board-loading-rune">ᛟ</div>
        <p>Preparando o tabuleiro...</p>
      </div>
    );
  }

  return (
    <div className="board-layout">

      {/* ── Token tooltip ── */}
      {tokenTooltip && (
        <div
          className="board-token-tooltip"
          style={{ left: tokenTooltip.x + 16, top: tokenTooltip.y - 10 }}
        >
          {tokenTooltip.portrait && (
            <img src={tokenTooltip.portrait} alt="" className="board-tooltip-avatar" />
          )}
          <div className="board-tooltip-body">
            <div className="board-tooltip-name">{tokenTooltip.name}</div>
            {tokenTooltip.sub && (
              <div className="board-tooltip-sub">{tokenTooltip.sub}</div>
            )}
            {tokenTooltip.hp != null && (
              <div className="board-tooltip-hp">
                ❤️ {tokenTooltip.hp}
                {tokenTooltip.maxHp != null ? `/${tokenTooltip.maxHp}` : ''} PV
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Context menu de token ── */}
      {tokenContextMenu && (
        <div
          className="board-token-context-menu"
          style={{ left: tokenContextMenu.x, top: tokenContextMenu.y }}
          onMouseLeave={() => setTokenContextMenu(null)}
        >
          <div className="board-token-context-label">{tokenContextMenu.token.label}</div>
          {tokenContextMenu.token.type === 'creature' && (
            <button
              className="board-token-context-item board-token-context-item--danger"
              onClick={() => handleRemoveCreatureToken(tokenContextMenu.token)}
            >
              ✕ Remover token
            </button>
          )}
        </div>
      )}

      {/* ── Topbar ── */}
      <div className="board-topbar">
        <div className="board-topbar-left">
          <Link to={`/campaigns/${campaignId}`} className="btn btn-ghost btn-sm">← Campanha</Link>
          <div className="board-session-info">
            <span className="board-campaign-name">{campaign?.name}</span>
            <span className="board-session-name">
              {session?.title || `Sessão ${session?.session_number}`}
            </span>
          </div>
        </div>

        <div className="board-topbar-center" />

        <div className="board-topbar-right">
          {session?.status === 'scheduled' && (
            isOwner
              ? <button className="btn btn-success btn-sm" onClick={handleStartSession} disabled={starting}>
                {starting ? '...' : '▶ Iniciar Sessão'}
              </button>
              : <span className="board-prep-badge">Pré-sessão</span>
          )}
          <span
            className={`board-socket-dot ${!socketConnected ? 'board-socket-dot--off' :
                isDirty ? 'board-socket-dot--dirty' :
                  'board-socket-dot--on'
              }`}
            title={
              !socketConnected ? 'Desconectado' :
                isDirty ? 'Alterações não salvas' :
                  'Conectado em tempo real'
            }
          />
          {isOwner && session?.status === 'active' && autoSaveStatus && (
            <span className={`board-autosave-badge board-autosave-${autoSaveStatus}`}>
              {autoSaveStatus === 'saving' ? '⟳ salvando...' : '✓ salvo'}
            </span>
          )}
          {isOwner && session?.status !== 'active' && (
            <button className="btn btn-primary btn-sm" onClick={handleSave} disabled={saving}>
              {saving ? 'Salvando...' : '💾 Salvar'}
            </button>
          )}
        </div>
      </div>

      <div className="board-body">

        {/* ── Sidebar esquerda: participantes + iniciativa ── */}
        <div className="board-sidebar-left" style={{ width: sidebarWidth }}>
          <div className="board-sidebar-resize-handle" onMouseDown={handleSidebarResizeStart} />
          <div className="board-panel-title">Participantes</div>
          {attendees.length === 0 ? (
            <p className="board-panel-empty">Nenhum participante</p>
          ) : (
            <ul className="board-attendees-list">
              {attendees.map(a => (
                <li key={a.id} className={`board-attendee-item${a.is_gm ? ' board-attendee-gm' : ''}`}>
                  {a.avatar_url
                    ? <img src={a.avatar_url} alt={a.username} className="board-attendee-avatar" />
                    : <span className="board-attendee-avatar board-attendee-initials">{a.username?.[0]?.toUpperCase() ?? '?'}</span>}
                  <span className="board-attendee-name">{a.username}</span>
                  {a.is_gm && <span className="board-attendee-gm-tag">Mestre</span>}
                </li>
              ))}
            </ul>
          )}


          {/* ── Chat integrado na sidebar esquerda ── */}
          <div className="board-chat-panel">
            <div className="board-chat-header">
              <span className="board-chat-header-icon">✦</span>
              Chat
              {!socketConnected && (
                <span className="board-chat-offline-badge">offline</span>
              )}
            </div>
            <div className="board-chat-messages">
              {chatMessages.map(msg => (
                <div key={msg.id} className={`board-chat-msg board-chat-msg--${msg.type}`}>
                  <span className="board-chat-author">{msg.username}</span>
                  {msg.type === 'roll' ? (
                    <span className="board-chat-roll">
                      <span className="board-chat-roll-icon">🎲</span>
                      {' rolou '}
                      <strong className="board-chat-roll-notation">{msg.notation}</strong>
                      {msg.rolls?.length > 1 && (
                        <span className="board-chat-roll-breakdown"> [{msg.rolls.join(', ')}]</span>
                      )}
                      {' → '}
                      <span className="board-chat-roll-total">{msg.total}</span>
                    </span>
                  ) : (
                    <span className="board-chat-text">{msg.text}</span>
                  )}
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <div className="board-chat-input-row">
              <input
                className="board-chat-input"
                placeholder="Mensagem..."
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && sendChat()}
                disabled={!socketConnected}
              />
              <button
                className="board-chat-send"
                onClick={sendChat}
                disabled={!socketConnected}
              >
                ↵
              </button>
            </div>
          </div>
        </div>

        {/* ── Área do tabuleiro ── */}
        <div
          ref={canvasRef}
          className="board-canvas-area"
          onMouseDown={handleCanvasMouseDown}
          onMouseMove={handleCanvasMouseMove}
          onMouseUp={handleCanvasMouseUp}
          onMouseLeave={handleCanvasMouseUp}
        >
          {state.map_url ? (
            <div ref={mapContainerRef} className="board-map-container">
              <img src={state.map_url} alt="Mapa" className="board-map-img" draggable={false} />
              {state.grid.visible && (
                <div
                  className="board-grid-overlay"
                  style={{ backgroundSize: `${state.grid.size}px ${state.grid.size}px` }}
                />
              )}
              {state.tokens.map(token => {
                const isDragging  = dragPos?.tokenId === token.id;
                const px          = isDragging ? dragPos.px : token.x * state.grid.size;
                const py          = isDragging ? dragPos.py : token.y * state.grid.size;
                const char        = token.character_id ? charsMap[token.character_id] : null;
                const thumbUrl    = char?.token?.thumbnail_url || token.thumbnail_url || char?.portrait_url;
                const borderCol   = char?.token?.border_color || token.color || 'var(--gold)';
                const tokenPx     = (token.size || 1) * state.grid.size;
                // mestre move qualquer token; player só move o próprio
                const canDrag = isOwner || Boolean(char?.is_mine);
                return (
                  <div
                    key={token.id}
                    className={`board-token${token.isTest ? ' board-token-test' : ''}${isDragging ? ' dragging' : ''}`}
                    style={{
                      left: `${px}px`,
                      top: `${py}px`,
                      borderColor: borderCol,
                      cursor: canDrag ? (isDragging ? 'grabbing' : 'grab') : 'default',
                      width: `${tokenPx}px`,
                      height: `${tokenPx}px`,
                      backgroundImage: thumbUrl ? `url(${thumbUrl})` : 'none',
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }}
                    title={token.label}
                    onContextMenu={e => {
                      if (!isOwner) return;
                      e.preventDefault();
                      e.stopPropagation();
                      setTokenContextMenu({ token, x: e.clientX, y: e.clientY });
                    }}
                    onMouseDown={e => handleTokenMouseDown(e, token, state.grid.size, canDrag)}
                    onMouseEnter={e => {
                      if (draggingRef.current) return;
                      setTokenTooltip({
                        name: char?.character_display_name ?? char?.character_name ?? token.label ?? '?',
                        sub: null,
                        portrait: null,
                        hp: char?.current_hp ?? null,
                        maxHp: char?.max_hp ?? null,
                        x: e.clientX,
                        y: e.clientY,
                      });
                    }}
                    onMouseLeave={() => setTokenTooltip(null)}
                  >
                    {!thumbUrl && (token.label || '?')[0].toUpperCase()}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="board-empty-map">
              <div className="board-empty-rune">ᛗ</div>
              <p>Nenhum mapa carregado</p>
              {isOwner && <p className="board-empty-hint">Defina um mapa no painel de configurações →</p>}
            </div>
          )}
        </div>

        {/* ── Sidebar direita: bancada ── */}
        <div className="board-sidebar-right">
          <div className="board-panel-title">Bancada</div>

          {/* ── Seção: Cenas ── */}
          {isOwner && (
            <div className="board-config-group">
              <label className="board-config-label">Cenas</label>

              <div className="board-scenes-list">
                {scenes.length === 0 && (
                  <p className="board-panel-empty">Nenhuma cena criada ainda.</p>
                )}
                {scenes.map(scene => (
                  <div key={scene.id} className={`board-scene-row${scene.is_active ? ' board-scene-row--active' : ''}`}>
                    {editingSceneId === scene.id ? (
                      <input
                        className="board-scene-name-input"
                        value={editingSceneName}
                        autoFocus
                        onChange={e => setEditingSceneName(e.target.value)}
                        onBlur={() => handleRenameScene(scene)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') handleRenameScene(scene);
                          if (e.key === 'Escape') setEditingSceneId(null);
                        }}
                      />
                    ) : (
                      <button
                        className="board-scene-name"
                        title={scene.is_active ? 'Cena ativa' : 'Clique para ativar'}
                        onClick={() => handleActivateScene(scene)}
                      >
                        {scene.is_active && <span className="board-scene-active-dot" />}
                        {scene.name}
                      </button>
                    )}
                    <div className="board-scene-actions">
                      <button
                        className="board-scene-action-btn"
                        title="Renomear"
                        onClick={() => { setEditingSceneId(scene.id); setEditingSceneName(scene.name); }}
                      >&#10002;</button>
                      {!scene.is_active && (
                        <button
                          className="board-scene-action-btn board-scene-action-btn--danger"
                          title="Deletar cena"
                          onClick={() => handleDeleteScene(scene)}
                        >&#10005;</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Criar nova cena */}
              <div className="board-scene-create">
                <input
                  className="board-scene-name-input"
                  placeholder="Nome da nova cena..."
                  value={newSceneName}
                  onChange={e => setNewSceneName(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleCreateScene()}
                />
                <button
                  className="btn btn-primary btn-sm"
                  onClick={handleCreateScene}
                  disabled={creatingScene || !newSceneName.trim()}
                >+</button>
              </div>
            </div>
          )}

          {/* ── Seção: Mapas ── */}
          {isOwner && (
            <div className="board-config-group">
              <div className="board-config-group-header">
                <label className="board-config-label" style={{ marginBottom: 0 }}>Mapas</label>
              </div>

              {importedMaps.length === 0 ? (
                <p className="board-panel-empty">Nenhum mapa na biblioteca.</p>
              ) : (
                <div className="board-map-library-list">
                  {importedMaps.map(m => {
                    const activeUrl = activeScene?.map?.image_url;
                    const mapUrl = m.image_url || m.thumbnail_url;
                    const isActive = activeUrl && activeUrl === mapUrl;
                    const cfg = mapConfigs[m.import_id] || {};
                    return (
                      <div key={m.import_id} className="board-map-library-item-wrap">
                        <button
                          className={`board-map-library-item${isActive ? ' board-map-library-item--active' : ''}`}
                          onClick={() => handleSelectMap(m)}
                          title={m.name}
                        >
                          {m.thumbnail_url ? (
                            <img src={m.thumbnail_url} alt={m.name} className="board-map-library-thumb" />
                          ) : (
                            <span className="board-map-library-placeholder">&#9672;</span>
                          )}
                          <span className="board-map-library-name">{m.name}</span>
                        </button>
                        <button
                          className="board-map-config-btn"
                          title="Configurar mapa"
                          onClick={() => setMapPopoverId(prev => prev === m.import_id ? null : m.import_id)}
                        >&#9881;</button>

                        {mapPopoverId === m.import_id && (
                          <div className="board-map-popover">
                            <div className="board-map-popover-row">
                              <span>Grade</span>
                              <select
                                value={cfg.grid_type || 'square'}
                                onChange={e => setMapConfigs(prev => ({ ...prev, [m.import_id]: { ...cfg, grid_type: e.target.value } }))}
                              >
                                <option value="square">Quadrada</option>
                                <option value="hex">Hexagonal</option>
                              </select>
                            </div>
                            <div className="board-map-popover-row">
                              <span>C&#233;lula (px)</span>
                              <input
                                type="number"
                                min={20}
                                max={200}
                                value={cfg.cell_size_px || 70}
                                onChange={e => setMapConfigs(prev => ({ ...prev, [m.import_id]: { ...cfg, cell_size_px: Number(e.target.value) } }))}
                              />
                            </div>
                            <button
                              className="btn btn-primary btn-sm"
                              style={{ width: '100%', marginTop: '0.4rem' }}
                              onClick={() => handleSaveMapConfig(m)}
                            >Aplicar</button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {state.map_url && (
                <div className="board-map-preview">
                  <img src={state.map_url} alt="Preview do mapa" />
                  {isOwner && (
                    <button
                      className="board-map-remove"
                      onClick={() => updateState({ map_url: '' })}
                      title="Remover mapa"
                    >&#10005;</button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── Seção: Grimório ── */}
          {isOwner && (
            <div className="board-config-group">
              <label className="board-config-label">Grim&#243;rio</label>
              {importedCreatures.length === 0 ? (
                <p className="board-panel-empty">Nenhuma criatura na biblioteca.</p>
              ) : (
                <div className="board-grimoire-list">
                  {importedCreatures.map(c => (
                    <button
                      key={c.import_id || c.content_id}
                      className="board-grimoire-item"
                      title={`Adicionar ${c.name} à cena`}
                      onClick={() => handleAddCreatureToken(c)}
                    >
                      {c.thumbnail_url ? (
                        <img src={c.thumbnail_url} alt={c.name} className="board-grimoire-thumb" />
                      ) : (
                        <span className="board-grimoire-placeholder">&#9760;</span>
                      )}
                      <span className="board-grimoire-name">{c.name}</span>
                      <span className="board-grimoire-add">+</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Fichas dos Jogadores ── */}
          {isOwner && (
            <div className="board-config-group">
              <label className="board-config-label">Fichas dos Jogadores</label>
              {Object.keys(charsMap).length === 0 ? (
                <p className="board-panel-empty" style={{ fontSize: '0.78rem' }}>
                  Nenhuma ficha cadastrada na campanha.
                </p>
              ) : (
                <div className="board-char-tokens-list">
                  {Object.values(charsMap).map(cc => {
                    const placed = state.tokens.some(t => t.character_id === cc.id);
                    return (
                      <div key={cc.id} className={`board-char-token-row${placed ? ' placed' : ''}`}>
                        <div className="board-char-token-portrait">
                          {cc.portrait_url
                            ? <img src={cc.portrait_url} alt={cc.character_name} />
                            : <span>{(cc.character_name?.[0] ?? '?').toUpperCase()}</span>}
                        </div>
                        <div className="board-char-token-info">
                          <span className="board-char-token-name">{cc.character_name}</span>
                          {cc.owner_username && (
                            <span className="board-char-token-owner">{cc.owner_username}</span>
                          )}
                        </div>
                        {placed ? (
                          <button
                            className="btn btn-danger board-char-token-btn"
                            onClick={() => handleRemoveCharToken(cc.id)}
                            title="Remover do tabuleiro"
                          >&#10005;</button>
                        ) : (
                          <button
                            className="btn btn-primary board-char-token-btn"
                            onClick={() => handleAddCharToken(cc)}
                            title="Colocar no tabuleiro"
                          >+</button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {!isOwner && (
            <p className="board-config-readonly">Apenas o mestre pode editar o tabuleiro.</p>
          )}
        </div>

        {/* ── Dice bar (bottom-center) ── */}
        <div className="board-dice-bar">
          <div className="board-dice-bar-label">
            <span className="board-dice-bar-label-icon">⚄</span>
            Rolar Dado
          </div>
          <div className="board-dice-bar-buttons">
            {[4, 6, 8, 10, 12, 20, 100].map(sides => (
              <button
                key={sides}
                className={`board-dice-btn${rollingDie === sides ? ' board-dice-btn--rolling' : ''}${!socketConnected ? ' board-dice-btn--disabled' : ''}`}
                onClick={() => rollDice(sides)}
                title={`Rolar 1d${sides}`}
                disabled={!socketConnected}
              >
                <span className="board-dice-btn-face">{sides}</span>
                <span className="board-dice-btn-label">d{sides}</span>
              </button>
            ))}
          </div>
        </div>

        {/* ── Overlay de resultado local (só quem rolou vê) ── */}
        {localRoll && (
          <div className="board-roll-overlay" key={localRoll.key}>
            <div className="board-roll-overlay-die">d{localRoll.sides}</div>
            <div className="board-roll-overlay-result">{localRoll.result}</div>
          </div>
        )}

      </div>
    </div>
  );
}

function AddInitiativeForm({ onAdd }) {
  const [name, setName] = useState('');
  const [roll, setRoll] = useState('');

  const handleAdd = () => {
    if (!name.trim() || roll === '') return;
    onAdd({ name: name.trim(), roll: Number(roll) });
    setName('');
    setRoll('');
  };

  return (
    <div className="board-initiative-add">
      <input
        className="form-input"
        placeholder="Nome"
        value={name}
        onChange={e => setName(e.target.value)}
      />
      <input
        className="form-input"
        type="number"
        placeholder="Roll"
        value={roll}
        onChange={e => setRoll(e.target.value)}
        style={{ width: '4.5rem' }}
      />
      <button className="btn btn-primary btn-sm" onClick={handleAdd}>+</button>
    </div>
  );
}
