import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, ChevronDown, X } from 'lucide-react';

/**
 * Reusable high-performance SearchableSelect component for large datasets
 * (registered suppliers, events, categories, etc.).
 * Works cleanly on desktop and mobile with keyboard navigation.
 */
const SearchableSelect = ({
  options = [], // Array of { value, label, sublabel, badge, keywords, raw }
  value = '',
  onChange,
  placeholder = 'Search and select...',
  searchPlaceholder = 'Type to search...',
  emptyMessage = 'No matching records found.',
  maxVisible = 80,
  disabled = false,
  allowClear = true,
  inputStyle = {},
  containerStyle = {}
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const selectedOption = useMemo(
    () => options.find(opt => String(opt.value) === String(value)) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = (query || '').trim().toLowerCase();
    if (!q) return options;
    const tokens = q.split(/\s+/).filter(Boolean);
    return options.filter(opt => {
      const haystack = `${opt.label || ''} ${opt.sublabel || ''} ${opt.badge || ''} ${opt.keywords || ''} ${opt.value || ''}`.toLowerCase();
      return tokens.every(tok => haystack.includes(tok));
    });
  }, [options, query]);

  const visibleOptions = useMemo(
    () => filteredOptions.slice(0, maxVisible),
    [filteredOptions, maxVisible]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query, isOpen]);

  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 15);
    } else if (!isOpen) {
      setQuery('');
    }
  }, [isOpen]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
    };
  }, []);

  const handleSelect = (opt) => {
    setIsOpen(false);
    setQuery('');
    if (onChange) {
      onChange(opt ? opt.value : '', opt || null);
    }
  };

  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === ' ') {
        e.preventDefault();
        if (!disabled) setIsOpen(true);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(prev => (visibleOptions.length > 0 ? Math.min(prev + 1, visibleOptions.length - 1) : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(prev => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (visibleOptions[activeIndex]) {
        handleSelect(visibleOptions[activeIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  return (
    <div
      ref={containerRef}
      style={{ position: 'relative', width: '100%', ...containerStyle }}
      onKeyDown={handleKeyDown}
    >
      <div
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        tabIndex={disabled ? -1 : 0}
        onClick={() => !disabled && setIsOpen(prev => !prev)}
        className="form-input"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.4rem',
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.65 : 1,
          minHeight: '36px',
          padding: '0.35rem 0.6rem',
          background: 'var(--bg-card, #ffffff)',
          border: isOpen ? '1px solid var(--color-primary, #9c1519)' : '1px solid var(--border-color, #cbd5e1)',
          borderRadius: '6px',
          ...inputStyle
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1, textAlign: 'left' }}>
          {selectedOption ? (
            <>
              <span style={{
                fontWeight: 600,
                fontSize: '0.82rem',
                color: 'var(--text-primary)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}>
                {selectedOption.label}
              </span>
              {selectedOption.sublabel && (
                <span style={{
                  fontSize: '0.7rem',
                  color: 'var(--text-secondary)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}>
                  {selectedOption.sublabel}
                </span>
              )}
            </>
          ) : (
            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {placeholder}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', flexShrink: 0 }}>
          {allowClear && selectedOption && !disabled && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleSelect(null);
              }}
              style={{
                background: 'none',
                border: 'none',
                padding: '0.1rem',
                cursor: 'pointer',
                color: 'var(--text-secondary)',
                display: 'flex',
                alignItems: 'center'
              }}
              title="Clear selection"
            >
              <X size={13} />
            </button>
          )}
          <ChevronDown
            size={15}
            style={{
              color: 'var(--text-secondary)',
              transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: 'transform 0.15s ease'
            }}
          />
        </div>
      </div>

      {isOpen && !disabled && (
        <div
          role="listbox"
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            minWidth: '250px',
            maxWidth: '92vw',
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
            boxShadow: '0 10px 28px rgba(15, 23, 42, 0.16)',
            zIndex: 1200,
            overflow: 'hidden'
          }}
        >
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.45rem 0.65rem',
            borderBottom: '1px solid #e2e8f0',
            background: '#f8fafc'
          }}>
            <Search size={14} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              onClick={(e) => e.stopPropagation()}
              style={{
                border: 'none',
                background: 'transparent',
                outline: 'none',
                width: '100%',
                fontSize: '0.82rem',
                color: '#0f172a'
              }}
            />
            {query && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setQuery('');
                  searchInputRef.current?.focus();
                }}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: 0, display: 'flex' }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div style={{ maxHeight: '260px', overflowY: 'auto' }}>
            {visibleOptions.length === 0 ? (
              <div style={{ padding: '1rem', textAlign: 'center', fontSize: '0.8rem', color: '#64748b' }}>
                {emptyMessage}
              </div>
            ) : (
              visibleOptions.map((opt, idx) => {
                const isSelected = String(opt.value) === String(value);
                const isHighlighted = idx === activeIndex;
                return (
                  <div
                    key={`${opt.value}-${idx}`}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelect(opt)}
                    style={{
                      padding: '0.5rem 0.7rem',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.5rem',
                      borderBottom: '1px solid #f1f5f9',
                      background: isSelected
                        ? 'rgba(156, 21, 25, 0.08)'
                        : isHighlighted
                        ? '#f1f5f9'
                        : '#ffffff'
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{
                        fontSize: '0.82rem',
                        fontWeight: isSelected ? 700 : 600,
                        color: isSelected ? 'var(--color-primary, #9c1519)' : '#0f172a',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}>
                        {opt.label}
                      </div>
                      {opt.sublabel && (
                        <div style={{
                          fontSize: '0.72rem',
                          color: '#64748b',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}>
                          {opt.sublabel}
                        </div>
                      )}
                    </div>
                    {opt.badge && (
                      <span
                        className="badge badge-info"
                        style={{ fontSize: '0.66rem', flexShrink: 0, whiteSpace: 'nowrap' }}
                      >
                        {opt.badge}
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {filteredOptions.length > maxVisible && (
            <div style={{
              padding: '0.35rem 0.65rem',
              fontSize: '0.7rem',
              color: '#64748b',
              background: '#f8fafc',
              borderTop: '1px solid #e2e8f0',
              textAlign: 'center'
            }}>
              Showing top {maxVisible} of {filteredOptions.length} matches — keep typing to refine
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SearchableSelect;
