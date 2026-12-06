export const ErrorText = ({ message }: { message: string }) =>
  message ? <p role="alert" className="text-sm text-red-600 dark:text-red-400">{message}</p> : null

export const Empty = ({ children }: { children: string }) =>
  <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>
