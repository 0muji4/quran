// Keyframes, which Panda's recipes and css() refer to by name.
export const globalCss = {
  '@keyframes appSpin': {
    from: { transform: 'rotate(0deg)' },
    to: { transform: 'rotate(360deg)' }
  },
  '@keyframes completionToastIn': {
    from: { opacity: 0, transform: 'translateY(8px)' },
    to: { opacity: 1, transform: 'translateY(0)' }
  }
};
