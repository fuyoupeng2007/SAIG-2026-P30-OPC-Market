import type { ReactNode } from "react";
export function Art({
  src,
  alt,
  cls = "",
}: {
  src: string;
  alt: string;
  cls?: string;
}) {
  return (
    <figure className={cls}>
      <img alt={alt} src={src} />
      <small>AI 生成示意</small>
    </figure>
  );
}
export function CardRenderer({
  image,
  title,
  children,
  footer,
}: {
  image: string;
  title: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <article className="product">
      <Art src={image} alt={title} />
      <div>
        <h3>{title}</h3>
        {children}
        <div className="row between">{footer}</div>
      </div>
    </article>
  );
}
