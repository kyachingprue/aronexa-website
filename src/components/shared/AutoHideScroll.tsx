import { useEffect, useRef, useState, type ReactNode } from 'react';

interface AutoHideScrollProps {
  children: ReactNode;
  className?: string;
}

export function AutoHideScroll({ children, className = '' }: AutoHideScrollProps) {
  const [scrolling, setScrolling] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleScroll = () => {
    setScrolling(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setScrolling(false);
    }, 850);
  };

  return (
    <div
      onScroll={handleScroll}
      data-scrolling={scrolling ? 'true' : 'false'}
      className={`subtle-scroll ${className}`}
    >
      {children}
    </div>
  );
}
