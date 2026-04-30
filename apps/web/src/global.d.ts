import type { JSX as ReactJSX } from 'react'

declare global {
  namespace JSX {
    // eslint-disable-next-line @typescript-eslint/no-empty-interface
    interface Element extends ReactJSX.Element {}
    // eslint-disable-next-line @typescript-eslint/no-empty-interface
    interface ElementClass extends ReactJSX.ElementClass {}
    interface ElementAttributesProperty {
      props: {}
    }
    interface ElementChildrenAttribute {
      children: {}
    }
    type IntrinsicElements = ReactJSX.IntrinsicElements
  }
}
