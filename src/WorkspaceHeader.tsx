import React, { useEffect, useRef, useState } from 'react';
import { Menu, MoreHorizontal, Power, Search, Terminal, Maximize, Minimize2, Target } from 'lucide-react';

import { VERSION_LABEL, VERSION_TITLE } from './siteInfo';
import { LabClock } from './features/LabClock';
import { OperatorChip } from './features/OperatorProfile';
import type { OperatorProfile } from './features/operator';
import { FROZEN_ITEMS, QUALIFICATION_GATED_ITEMS, TWIN_PLATFORM, twinPlatformStatus } from './simulation/twinPlatform';

type Props = {
  state: any;
  navOptions: { id: string; label: string }[];
  focus: boolean;
  fullscreen: boolean;
  journalOpen: boolean;
  alarms: number;
  onNavigate: (id: string) => void;
  onNavigation: () => void;
  onJournal: () => void;
  onFocus: () => void;
  onFullscreen: () => void;
  onPower: () => void;
  onSearch: () => void;
  onTool: (tool: string) => void;
  onMode: (mode: string) => void;
  onSpeed: (speed: number) => void;
  detailsOpen: boolean;
  onDetails: () => void;
  settings: React.ReactNode;
  operator: OperatorProfile;
  onOperator: () => void;
};

export default function WorkspaceHeader(props: Props) {
  const [toolsOpen, setToolsOpen] = useState(false);
  const toolsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!toolsRef.current?.contains(e.target as Node)) setToolsOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolsOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  const tool = (name: string) => {
    setToolsOpen(false);
    props.onTool(name);
  };
  return (
    <header className="workspace-header">
      <div className="workspace-brand">
        <button type="button" className="chrome-button icon-button" aria-label="Toggle navigation" onClick={props.onNavigation} title="Navigation">
          <Menu size={17} />
        </button>
        <a className="workspace-logo" href="https://spheredesci.org/demo" target="_blank" rel="noreferrer" aria-label="S.P.H.E.R.E. project website">
          <img className="workspace-logo-mark" src="/brand/sphere-mark.svg" alt="" width={102} height={110} /><span>S.P.H.E.R.E.<small>SIMULATOR</small></span>
        </a>
        <button
          type="button"
          className="app-version"
          data-app-version
          title={`${VERSION_TITLE} — View chronological changelog`}
          aria-label={`${VERSION_TITLE}. Open Version and Changes`}
          onClick={() => props.onNavigate('changelog')}
        >
          {VERSION_LABEL}
        </button>
        <button type="button" onClick={() => props.onNavigate('validation')} title="Synthetic educational simulator. Pre-results; no real instrument is connected. Frozen geometry: 4 in (101.6 mm) OD hollow copper sphere, 1.5875 mm wall, ~21 kHz breathing-mode estimate, modal survey pending."
          className="header-truth-pill" style={{ fontSize: 10, fontWeight: 800, letterSpacing: 0.6, color: '#fbbf24', border: '1px solid rgba(251,191,36,.55)', borderRadius: 6, padding: '3px 7px', whiteSpace: 'nowrap' }}>
          LEVEL 0 · SYNTHETIC · PRE-RESULTS
        </button>
        <span role="note" aria-label="Twin controlled measurement platform status, simulated and planned"
          title={`${TWIN_PLATFORM.rationale} ${TWIN_PLATFORM.status}. Frozen: ${FROZEN_ITEMS.join('; ')}. Qualification-gated: ${QUALIFICATION_GATED_ITEMS.join('; ')}. All planned/simulated, not measured.`}
          className="header-twin-chips" style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 4, fontSize: 9, fontWeight: 700, letterSpacing: 0.4 }}>
          <span style={{ color: '#7dd3fc', border: '1px solid rgba(125,211,252,.55)', borderRadius: 6, padding: '3px 7px', whiteSpace: 'nowrap' }}>
            TWIN ×2 · SIM/PLANNED
          </span>
          {twinPlatformStatus(props.state).slice(1).map(item => (
            <span key={item.id} title={`${item.label}: ${item.value}`}
              style={{ color: item.ok ? '#86efac' : '#fdba74', border: `1px solid ${item.ok ? 'rgba(134,239,172,.45)' : 'rgba(253,186,116,.55)'}`, borderRadius: 6, padding: '3px 6px', whiteSpace: 'nowrap' }}>
              {item.label.replace(' ×2','').replace('Double ','').replace('Seismic ','').replace(' clock','')}: {item.ok ? 'OK' : 'CHECK'}
            </span>
          ))}
        </span>
      </div>
      <select className="workspace-view-select" aria-label="Active workspace" value={props.state.ui.active} onChange={e => props.onNavigate(e.target.value)}>
        {props.navOptions.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
      </select>
      <div className="workspace-actions">
        <LabClock variant="chip" />
        <OperatorChip operator={props.operator} onClick={props.onOperator} />
        <button className="chrome-button icon-button" aria-label="Search commands" title="Search commands (Ctrl/Cmd+K)" onClick={props.onSearch}><Search size={16} /></button>
        <button className={`chrome-button ${props.journalOpen ? 'is-active' : ''}`} aria-label={props.journalOpen ? 'Collapse operations journal' : 'Open operations journal'} aria-expanded={props.journalOpen} aria-controls="operations-journal" onClick={props.onJournal}>
          <Terminal size={16} /><span className="chrome-action-label">Journal</span><span className="chrome-count">{props.state.events.length}</span>
        </button>
        <button className={`chrome-button ${props.focus ? 'is-active' : ''}`} aria-label={props.focus ? 'Exit instrument focus' : 'Focus instrument'} aria-pressed={props.focus} title={props.focus ? 'Restore workspace (Escape)' : 'Focus instrument (F)'} onClick={props.onFocus}>
          {props.focus ? <Minimize2 size={16} /> : <Maximize size={16} />}<span className="chrome-action-label">{props.focus ? 'Exit focus' : 'Focus'}</span>
        </button>
        <button className="chrome-button icon-button" aria-label={props.fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'} title="Browser fullscreen, with focus-mode fallback" onClick={props.onFullscreen}>
          {props.fullscreen ? <Minimize2 size={18} /> : <Maximize size={18} />}
        </button>
        <div className="workspace-tools" ref={toolsRef}>
          <button className="chrome-button icon-button" aria-label="Workspace tools" aria-expanded={toolsOpen} aria-controls="workspace-tools-panel" onClick={() => setToolsOpen(v => !v)}><MoreHorizontal size={20} /></button>
          {toolsOpen && (
            <div id="workspace-tools-panel" className="workspace-tools-panel">
              <strong>Workspace tools</strong>
              <button onClick={() => tool('wizard')}>Startup Wizard</button>
              <button onClick={() => tool('videos')}>Videos</button>
              <button onClick={() => tool('procedure')}>Procedure</button>
              <button onClick={() => tool('glossary')}>Glossary</button>
              <button onClick={() => { setToolsOpen(false); props.onNavigate('changelog'); }}>Version &amp; changes ({VERSION_LABEL})</button>
              <button onClick={() => tool('share')}>Copy link to this page</button>
              <button onClick={() => tool('shortcuts')}>Keyboard shortcuts (?)</button>
              <button aria-pressed={props.detailsOpen} onClick={props.onDetails}>{props.detailsOpen ? 'Hide detailed telemetry' : 'Show detailed telemetry'}</button>
              <label>Operating mode
                <select aria-label="Operating mode" value={props.state.facility.mode} onChange={e => props.onMode(e.target.value)}>
                  <option value="training">Training</option><option value="free">Free lab</option><option value="challenge">Challenge</option><option value="peer">Peer review</option>
                </select>
              </label>
              <label>Simulation speed
                <select aria-label="Simulation speed" value={props.state.facility.speed} onChange={e => props.onSpeed(Number(e.target.value))}>
                  <option value={1}>1× real time</option><option value={10}>10× accelerated</option><option value={60}>60× accelerated</option>
                </select>
              </label>
              {props.settings}
              <small>F: focus · Escape: restore · Ctrl/Cmd+K: search</small>
            </div>
          )}
        </div>
        <button className={`chrome-button breaker-button ${props.state.facility.power ? 'power-on' : 'power-off'}`} aria-label={`MAIN BREAKER ${props.state.facility.power ? 'ON' : 'OFF'}`} onClick={props.onPower}>
          <Power size={16} /><span>Power {props.state.facility.power ? 'ON' : 'OFF'}</span>
        </button>
      </div>
    </header>
  );
}
