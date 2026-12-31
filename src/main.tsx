import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { MotionConfig } from 'framer-motion';
import { store } from '@/app/store';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import App from '@/App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <Provider store={store}>
        <MotionConfig reducedMotion="user">
          <App />
        </MotionConfig>
      </Provider>
    </ErrorBoundary>
  </StrictMode>
);
