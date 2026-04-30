import { type HTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode
}

function Card({ className, ...props }: CardProps): JSX.Element {
  return (
    <div
      className={cn('rounded-xl border bg-card text-card-foreground shadow', className)}
      {...props}
    />
  )
}

interface CardHeaderProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode
}

function CardHeader({ className, ...props }: CardHeaderProps): JSX.Element {
  return <div className={cn('flex flex-col space-y-1.5 p-6', className)} {...props} />
}

interface CardTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  children?: ReactNode
}

function CardTitle({ className, ...props }: CardTitleProps): JSX.Element {
  return (
    <h3
      className={cn('font-semibold leading-none tracking-tight', className)}
      {...props}
    />
  )
}

interface CardDescriptionProps extends HTMLAttributes<HTMLParagraphElement> {
  children?: ReactNode
}

function CardDescription({ className, ...props }: CardDescriptionProps): JSX.Element {
  return (
    <p className={cn('text-sm text-muted-foreground', className)} {...props} />
  )
}

interface CardContentProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode
}

function CardContent({ className, ...props }: CardContentProps): JSX.Element {
  return <div className={cn('p-6 pt-0', className)} {...props} />
}

interface CardFooterProps extends HTMLAttributes<HTMLDivElement> {
  children?: ReactNode
}

function CardFooter({ className, ...props }: CardFooterProps): JSX.Element {
  return <div className={cn('flex items-center p-6 pt-0', className)} {...props} />
}

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent }
