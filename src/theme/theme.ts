"use client";

import { alpha, createTheme, responsiveFontSizes } from "@mui/material/styles";

let theme = createTheme({
  cssVariables: true,
  palette: {
    mode: "light",
    primary: {
      main: "#1677ff",
      light: "#5ba1ff",
      dark: "#0f4dc6",
      contrastText: "#f7fbff"
    },
    secondary: {
      main: "#6a7fa2",
      light: "#aab9d0",
      dark: "#43546f"
    },
    background: {
      default: "#eff3f8",
      paper: "rgba(255, 255, 255, 0.82)"
    },
    text: {
      primary: "#101828",
      secondary: "#5f6b7b"
    },
    divider: "rgba(116, 131, 151, 0.18)",
    success: {
      main: "#14a173"
    }
  },
  shape: {
    borderRadius: 28
  },
  typography: {
    fontFamily:
      '"SamsungOne", "Manrope", "Segoe UI", "Roboto", "Helvetica Neue", sans-serif',
    h1: {
      fontSize: "clamp(3rem, 8vw, 5.25rem)",
      lineHeight: 0.96,
      fontWeight: 800,
      letterSpacing: "-0.065em"
    },
    h2: {
      fontSize: "clamp(2.2rem, 6vw, 3.7rem)",
      lineHeight: 0.96,
      fontWeight: 800,
      letterSpacing: "-0.055em"
    },
    h3: {
      fontSize: "clamp(1.7rem, 4vw, 2.4rem)",
      lineHeight: 1.04,
      fontWeight: 800,
      letterSpacing: "-0.04em"
    },
    h4: {
      fontSize: "clamp(1.45rem, 3vw, 1.9rem)",
      lineHeight: 1.1,
      fontWeight: 700,
      letterSpacing: "-0.03em"
    },
    h5: {
      fontSize: "1.2rem",
      lineHeight: 1.15,
      fontWeight: 700,
      letterSpacing: "-0.025em"
    },
    h6: {
      fontSize: "1.05rem",
      lineHeight: 1.15,
      fontWeight: 700,
      letterSpacing: "-0.025em"
    },
    subtitle1: {
      fontSize: "1rem",
      lineHeight: 1.45,
      fontWeight: 600
    },
    body1: {
      fontSize: "0.98rem",
      lineHeight: 1.65
    },
    body2: {
      fontSize: "0.9rem",
      lineHeight: 1.55
    },
    button: {
      textTransform: "none",
      fontWeight: 700,
      letterSpacing: "-0.015em"
    }
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        html: {
          height: "100%",
          scrollBehavior: "smooth"
        },
        body: {
          minHeight: "100%",
          background:
            "radial-gradient(circle at top, rgba(22, 119, 255, 0.16), transparent 30%), radial-gradient(circle at 20% 20%, rgba(255, 255, 255, 0.92), transparent 34%), linear-gradient(180deg, #f8fbff 0%, #eef3f9 42%, #e7edf6 100%)",
          color: "#101828"
        },
        "*": {
          boxSizing: "border-box"
        },
        "a": {
          color: "inherit"
        },
        "::selection": {
          backgroundColor: "rgba(22, 119, 255, 0.18)"
        }
      }
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true
      },
      styleOverrides: {
        root: {
          minHeight: 52,
          borderRadius: 999,
          paddingInline: 20
        },
        contained: {
          boxShadow: "0 18px 32px rgba(22, 119, 255, 0.16)"
        }
      }
    },
    MuiCard: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
          backgroundColor: "rgba(255, 255, 255, 0.94)",
          backdropFilter: "blur(18px)",
          border: "1px solid rgba(255, 255, 255, 0.92)",
          boxShadow: "0 24px 60px rgba(15, 23, 42, 0.06)"
        }
      }
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none"
        }
      }
    },
    MuiTextField: {
      defaultProps: {
        variant: "filled"
      }
    },
    MuiFilledInput: {
      styleOverrides: {
        root: {
          overflow: "hidden",
          borderRadius: 24,
          backgroundColor: "rgba(246, 249, 253, 0.94)",
          border: "1px solid rgba(126, 143, 166, 0.14)",
          transition: "border-color 160ms ease, box-shadow 160ms ease, background-color 160ms ease",
          "&:before, &:after": {
            display: "none"
          },
          "&:hover": {
            backgroundColor: "rgba(250, 252, 255, 0.98)"
          },
          "&.Mui-focused": {
            backgroundColor: "#fbfdff",
            borderColor: alpha("#1677ff", 0.42),
            boxShadow: "0 0 0 5px rgba(22, 119, 255, 0.12)"
          }
        },
        input: {
          paddingTop: 26,
          paddingBottom: 10
        }
      }
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          color: "#6a7688"
        }
      }
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 999,
          fontWeight: 600,
          backgroundColor: "rgba(240, 245, 251, 0.98)"
        }
      }
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 32,
          backgroundColor: "rgba(252, 254, 255, 0.92)",
          backdropFilter: "blur(30px)"
        }
      }
    },
    MuiBottomNavigation: {
      styleOverrides: {
        root: {
          minHeight: 76
        }
      }
    }
  }
});

theme = responsiveFontSizes(theme);

export default theme;
