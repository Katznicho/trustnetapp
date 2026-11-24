import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleProp,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
  ViewStyle,
  type TextInputProps,
} from 'react-native';

type KeyboardFormApi = {
  onFocus: (event: any) => void;
  onBlur: () => void;
};

const KeyboardFormContext = createContext<KeyboardFormApi | null>(null);

export function FormTextInput(props: TextInputProps) {
  const form = useContext(KeyboardFormContext);
  return (
    <TextInput
      {...props}
      onFocus={(event) => {
        props.onFocus?.(event);
        form?.onFocus(event);
      }}
      onBlur={(event) => {
        props.onBlur?.(event);
        form?.onBlur();
      }}
    />
  );
}

type KeyboardAwareFormProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  showsVerticalScrollIndicator?: boolean;
};

const LABEL_SPACE = 56;

function attachInputFocus(
  children: ReactNode,
  onFocus: (event: { target?: { measureInWindow?: Function } }) => void,
  onBlur: () => void
): ReactNode {
  return Children.map(children, (child) => {
    if (!isValidElement(child)) {
      return child;
    }

    const element = child as ReactElement<{
      children?: ReactNode;
      onFocus?: (event: any) => void;
      onBlur?: (event: any) => void;
    }>;
    const nested =
      element.props.children != null && typeof element.props.children !== 'function'
        ? attachInputFocus(element.props.children, onFocus, onBlur)
        : element.props.children;

    if (element.type === TextInput) {
      return cloneElement(element, {
        onFocus: (event: any) => {
          element.props.onFocus?.(event);
          onFocus(event);
        },
        onBlur: (event: any) => {
          element.props.onBlur?.(event);
          onBlur();
        },
      });
    }

    if (nested === element.props.children) {
      return element;
    }

    return cloneElement(element, { children: nested });
  });
}

export function KeyboardAwareForm({
  children,
  style,
  contentContainerStyle,
  showsVerticalScrollIndicator = true,
}: KeyboardAwareFormProps) {
  const scrollRef = useRef<ScrollView>(null);
  const viewportRef = useRef<View>(null);
  const scrollY = useRef(0);
  const { height: windowHeight } = useWindowDimensions();
  const [isInputFocused, setIsInputFocused] = useState(false);
  const keyboardRoom = Math.max(320, Math.round(windowHeight * 0.45));

  const scrollFocusedInputIntoView = useCallback((input?: any) => {
    const node = input ?? TextInput.State.currentlyFocusedInput();
    const scroller = scrollRef.current;
    const viewport = viewportRef.current;
    if (!node || !scroller || !viewport || typeof node.measureInWindow !== 'function') {
      return;
    }

    viewport.measureInWindow((_sx: number, scrollViewY: number) => {
      node.measureInWindow((_ix: number, inputY: number) => {
        const delta = inputY - scrollViewY - LABEL_SPACE;
        if (Math.abs(delta) < 8) {
          return;
        }
        scroller.scrollTo({
          y: Math.max(0, scrollY.current + delta),
          animated: true,
        });
      });
    });
  }, []);

  const handleInputFocus = useCallback(
    (event: { target?: { measureInWindow?: Function } }) => {
      setIsInputFocused(true);
      const target = event?.target ?? TextInput.State.currentlyFocusedInput();
      requestAnimationFrame(() => scrollFocusedInputIntoView(target));
      setTimeout(() => scrollFocusedInputIntoView(), 80);
      setTimeout(() => scrollFocusedInputIntoView(), 320);
    },
    [scrollFocusedInputIntoView]
  );

  const handleInputBlur = useCallback(() => {
    setTimeout(() => {
      if (!TextInput.State.currentlyFocusedInput()) {
        setIsInputFocused(false);
      }
    }, 80);
  }, []);

  const formApi = useMemo(
    () => ({ onFocus: handleInputFocus, onBlur: handleInputBlur }),
    [handleInputFocus, handleInputBlur]
  );
  const enhancedChildren = attachInputFocus(children, handleInputFocus, handleInputBlur);

  const scrollView = (
    <View ref={viewportRef} style={styles.scroll}>
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[
          contentContainerStyle,
          styles.content,
          { paddingBottom: isInputFocused ? keyboardRoom : 48 },
        ]}
        keyboardShouldPersistTaps="always"
        keyboardDismissMode="none"
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        showsVerticalScrollIndicator={showsVerticalScrollIndicator}
        scrollEventThrottle={16}
        onScroll={(event) => {
          scrollY.current = event.nativeEvent.contentOffset.y;
        }}
      >
        {enhancedChildren}
      </ScrollView>
    </View>
  );

  if (Platform.OS === 'ios') {
    return (
      <KeyboardFormContext.Provider value={formApi}>
        <KeyboardAvoidingView
          style={[styles.container, style]}
          behavior="padding"
          keyboardVerticalOffset={88}
        >
          {scrollView}
        </KeyboardAvoidingView>
      </KeyboardFormContext.Provider>
    );
  }

  return (
    <KeyboardFormContext.Provider value={formApi}>
      <View style={[styles.container, style]}>{scrollView}</View>
    </KeyboardFormContext.Provider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
});
