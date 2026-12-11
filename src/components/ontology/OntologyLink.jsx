import React from 'react';
import { Link } from 'react-router-dom';

export default function OntologyLink({ href, className, children, ...props }) {
  return /^https?:\/\//i.test(href || '')
    ? <a href={href} className={className} {...props}>{children}</a>
    : <Link to={href || '/SystemMap'} className={className} {...props}>{children}</Link>;
}
